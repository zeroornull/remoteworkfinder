import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { ensureSchema } from '../src/lib/server/db/client.ts'
import { attemptLogin, redirectTarget, saveAdminPassword } from '../src/lib/server/admin-auth.ts'
import { requestManualCrawl } from '../src/lib/server/crawl-admin.ts'
import { runAll } from '../src/lib/crawl/run.ts'

function tempDb() {
  const dir = mkdtempSync(join(tmpdir(), 'rwf-admin-'))
  const db = new Database(join(dir, 'catalog.sqlite'))
  ensureSchema(db)
  return {
    db,
    cleanup() {
      db.close()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

function restoreEnv(previous) {
  if (previous === undefined) delete process.env.ADMIN_PASSWORD
  else process.env.ADMIN_PASSWORD = previous
}

function cookieJar() {
  let value
  return {
    set(name, token) {
      if (name === 'admin') value = token
    },
    get(name) {
      return name === 'admin' ? value : undefined
    },
    delete(name) {
      if (name === 'admin') value = undefined
    },
  }
}

function tokenOf(db) {
  return db.prepare(`SELECT value FROM meta WHERE key = 'admin_token'`).get()?.value
}

describe('admin', { concurrency: false }, () => {
  test('with no env password and no hash, / redirects to /admin/setup', () => {
    const previous = process.env.ADMIN_PASSWORD
    delete process.env.ADMIN_PASSWORD
    const { db, cleanup } = tempDb()
    try {
      assert.equal(redirectTarget('/', db), '/admin/setup')
    } finally {
      cleanup()
      restoreEnv(previous)
    }
  })

  test('first setup POST stores a hash and a second POST does not replace it', () => {
    const previous = process.env.ADMIN_PASSWORD
    delete process.env.ADMIN_PASSWORD
    const password = randomBytes(12).toString('hex')
    const { db, cleanup } = tempDb()
    try {
      assert.equal(saveAdminPassword(db, password).ok, true)
      const stored = db.prepare(`SELECT value FROM meta WHERE key = 'admin_password_hash'`).get().value
      assert.equal(typeof stored, 'string')
      assert.equal(stored === password, false)
      assert.equal(stored.includes(password), false)
      const again = saveAdminPassword(db, randomBytes(12).toString('hex'))
      assert.equal(again.ok, false)
      assert.equal(db.prepare(`SELECT value FROM meta WHERE key = 'admin_password_hash'`).get().value, stored)
      const jar = cookieJar()
      const login = attemptLogin(db, password, jar)
      assert.equal(login.ok, true)
      assert.equal(jar.get('admin'), tokenOf(db))
      assert.equal(redirectTarget('/', db), null)
    } finally {
      cleanup()
      restoreEnv(previous)
    }
  })

  test('wrong password does not set the cookie', () => {
    const previous = process.env.ADMIN_PASSWORD
    process.env.ADMIN_PASSWORD = randomBytes(12).toString('hex')
    const { db, cleanup } = tempDb()
    try {
      const jar = cookieJar()
      const result = attemptLogin(db, randomBytes(12).toString('hex'), jar)
      assert.equal(result.ok, false)
      assert.equal(result.message, '密码不对')
      assert.equal(jar.get('admin'), undefined)
      assert.equal(tokenOf(db), undefined)
    } finally {
      cleanup()
      restoreEnv(previous)
    }
  })

  test('the right password sets a cookie that matches the stored token', () => {
    const previous = process.env.ADMIN_PASSWORD
    const password = randomBytes(12).toString('hex')
    process.env.ADMIN_PASSWORD = password
    const { db, cleanup } = tempDb()
    try {
      const jar = cookieJar()
      const result = attemptLogin(db, password, jar)
      assert.equal(result.ok, true)
      const token = tokenOf(db)
      assert.equal(typeof token, 'string')
      assert.equal(jar.get('admin'), token)
    } finally {
      cleanup()
      restoreEnv(previous)
    }
  })

  test('a second trigger while a fresh unfinished row exists does not call runAll', async () => {
    const { db, cleanup } = tempDb()
    try {
      db.prepare(`INSERT INTO crawl_runs (started_at, ok) VALUES (?, 0)`).run(new Date().toISOString())
      let called = false
      const result = requestManualCrawl(db, async () => {
        called = true
        return { skipped: true, failures: [] }
      })
      await new Promise((resolve) => setImmediate(resolve))
      assert.equal(result.status, 409)
      assert.equal(called, false)
    } finally {
      cleanup()
    }
  })

  test('after one source finishes, detail contains that source and the total', async () => {
    const { db, cleanup } = tempDb()
    let release = () => {}
    const gate = new Promise((resolve) => {
      release = resolve
    })
    let snap = null
    try {
      const pending = runAll({
        db,
        today: '2026-04-08',
        rates: null,
        sources: { alpha: true, beta: true },
        read: async () => ({ updatedAt: null, records: {} }),
        write: async () => {},
        lock: { acquire: async () => async () => {} },
        log: () => {},
        crawl: async (name) => {
          if (name === 'beta') {
            snap = JSON.parse(db.prepare('SELECT detail FROM crawl_runs').get().detail)
            release()
          }
          return { kept: [], counts: { scanned: 0, kept: 0, rejected: 0 } }
        },
      })
      await gate
      assert.equal(snap.total, 2)
      assert.equal(snap.steps.some((step) => step.name === 'alpha'), true)
      await pending
    } finally {
      release()
      cleanup()
    }
  })
})
