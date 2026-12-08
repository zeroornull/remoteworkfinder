import { mock, test } from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import { ensureSchema } from '../src/lib/server/db/client.ts'
import { runAll } from '../src/lib/crawl/run.ts'

function harness(extra) {
  const calls = []
  const writes = []
  let releases = 0
  return {
    calls,
    writes,
    releaseCount: () => releases,
    options: {
      today: '2026-04-08',
      rates: null,
      read: async () => ({ updatedAt: null, records: {} }),
      write: async (catalog) => {
        writes.push(catalog)
      },
      lock: {
        acquire: async () => async () => {
          releases += 1
        },
      },
      log: () => {},
      ...extra,
    },
  }
}

test('one thrown source still writes the kept row', async () => {
  const { writes, releaseCount, options } = harness({
    sources: { alpha: true, beta: true },
    crawl: async (name) => {
      if (name === 'beta') throw new Error('down')
      return {
        kept: [{ id: 'job-1', title: 'Kept' }],
        counts: { scanned: 1, kept: 1, rejected: 0 },
      }
    },
  })
  const result = await runAll(options)
  assert.equal(writes.length, 1)
  assert.equal(writes[0].records['job-1'].id, 'job-1')
  assert.equal(writes[0].records['job-1'].lastSeen, '2026-04-08')
  assert.deepEqual(result.failures, [{ name: 'beta', message: 'down' }])
  assert.equal(result.skipped, false)
  assert.equal(releaseCount(), 1)
})

test('lock miss does not crawl or write', async () => {
  let crawled = false
  let written = false
  const result = await runAll({
    today: '2026-04-08',
    rates: null,
    crawl: async () => {
      crawled = true
      return { kept: [], counts: { scanned: 0, kept: 0, rejected: 0 } }
    },
    read: async () => {
      throw new Error('read')
    },
    write: async () => {
      written = true
    },
    lock: { acquire: async () => null },
    log: () => {},
  })
  assert.equal(result.skipped, true)
  assert.deepEqual(result.failures, [])
  assert.equal(crawled, false)
  assert.equal(written, false)
})

test('every source throwing skips the write', async () => {
  let written = false
  const result = await runAll({
    today: '2026-04-08',
    rates: null,
    sources: { alpha: true, beta: true },
    crawl: async (name) => {
      throw new Error(`${name} down`)
    },
    read: async () => ({ updatedAt: null, records: {} }),
    write: async () => {
      written = true
    },
    lock: { acquire: async () => async () => {} },
    log: () => {},
  })
  assert.equal(written, false)
  assert.equal(result.failures.length, 2)
  assert.equal(result.skipped, false)
})

test('a caller-supplied lock is not refreshed', async () => {
  let refreshes = 0
  let intervals = 0
  const original = globalThis.setInterval
  globalThis.setInterval = (...args) => {
    intervals += 1
    return original(...args)
  }
  try {
    const { options } = harness({
      sources: { alpha: true },
      crawl: async () => ({ kept: [], counts: { scanned: 0, kept: 0, rejected: 0 } }),
      lock: {
        acquire: async () => async () => {},
        refresh: async () => {
          refreshes += 1
          return true
        },
      },
    })
    await runAll(options)
    assert.equal(refreshes, 0)
    assert.equal(intervals, 0)
  } finally {
    globalThis.setInterval = original
  }
})

test('a lost lease skips the write', async () => {
  mock.timers.enable({ apis: ['setInterval'] })
  let written = false
  const logs = []
  let releaseCrawl
  const started = new Promise(resolve => {
    releaseCrawl = resolve
  })
  let markReady
  const ready = new Promise(resolve => {
    markReady = resolve
  })
  const redis = {
    async set() {
      return 'OK'
    },
    async eval(script) {
      return String(script).includes('expire') ? 0 : 1
    },
    disconnect() {},
  }
  try {
    const pending = runAll({
      today: '2026-04-08',
      rates: null,
      redis,
      sources: { alpha: true },
      read: async () => ({ updatedAt: null, records: {} }),
      crawl: async () => {
        markReady()
        await started
        return { kept: [{ id: 'job-1' }], counts: { scanned: 1, kept: 1, rejected: 0 } }
      },
      write: async () => {
        written = true
      },
      log: message => {
        logs.push(message)
      },
    })
    await ready
    mock.timers.tick(60_000)
    await new Promise(resolve => setImmediate(resolve))
    await new Promise(resolve => setImmediate(resolve))
    releaseCrawl()
    const result = await pending
    assert.equal(written, false)
    assert.equal(result.skipped, true)
    assert.deepEqual(result.failures, [])
    assert.ok(logs.includes('skip lock lost\n'))
  } finally {
    mock.timers.reset()
  }
})

test('a thrown read finishes the crawl run', async () => {
  const db = new Database(':memory:')
  ensureSchema(db)
  await assert.rejects(() => runAll({
    db,
    today: '2026-04-08',
    rates: null,
    sources: { alpha: true },
    read: async () => {
      throw new Error('read broke')
    },
    write: async () => {},
    lock: { acquire: async () => async () => {} },
    log: () => {},
  }), /read broke/)
  const row = db.prepare('SELECT ok, finished_at, detail FROM crawl_runs').get()
  assert.equal(row.ok, 0)
  assert.ok(row.finished_at)
  assert.match(row.detail, /read broke/)
})
