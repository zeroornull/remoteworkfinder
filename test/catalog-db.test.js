import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import Database from 'better-sqlite3'
import { ensureSchema } from '../src/lib/server/db/client.ts'
import { queryRecords, readCatalog, writeCatalog } from '../src/lib/server/db/catalog.ts'
import { CATALOG_PATH } from '../src/lib/crawl/catalog.ts'

function memoryDb() {
  const db = new Database(':memory:')
  ensureSchema(db)
  return db
}

function row(id, extra) {
  return {
    id,
    source: 'v2ex',
    catalog: 'jobs',
    title: id,
    url: `https://example.test/${id}`,
    location: '',
    eligibility: null,
    pay: null,
    heat: null,
    ...extra,
  }
}

test('round-trips json columns and keeps rows missing from the write', async () => {
  const db = memoryDb()
  writeCatalog(db, {
    updatedAt: '2026-04-01',
    records: {
      keep: row('keep', { heat: { replies: 2 } }),
      drop: row('drop'),
    },
  })
  writeCatalog(db, {
    updatedAt: '2026-04-02',
    records: {
      keep: row('keep', {
        title: 'kept',
        eligibility: 'china',
        pay: { currency: 'CNY', amount: 100 },
        heat: null,
        lastSeen: '2026-04-02',
      }),
    },
  })
  db.prepare(`UPDATE records SET eligibility = ? WHERE id = ?`).run('{', 'drop')
  const catalog = await readCatalog(db)
  assert.equal(catalog.updatedAt, '2026-04-02')
  assert.equal(catalog.records.keep.title, 'kept')
  assert.equal(catalog.records.keep.eligibility, 'china')
  assert.deepEqual(catalog.records.keep.pay, { currency: 'CNY', amount: 100 })
  assert.equal(catalog.records.keep.heat, null)
  assert.equal(catalog.records.keep.lastSeen, '2026-04-02')
  assert.equal(catalog.records.drop.id, 'drop')
  assert.equal(catalog.records.drop.eligibility, null)
})

test('imports catalog.json when the records table is empty', async () => {
  const existed = existsSync(CATALOG_PATH)
  const previous = existed ? await readFile(CATALOG_PATH) : null
  await mkdir('data', { recursive: true })
  try {
    await writeFile(CATALOG_PATH, `${JSON.stringify({
      updatedAt: '2026-03-01',
      records: {
        imported: row('imported', { catalog: 'domestic', heat: { replies: 1 } }),
      },
    })}\n`)
    const catalog = await readCatalog(memoryDb())
    assert.equal(catalog.updatedAt, '2026-03-01')
    assert.equal(catalog.records.imported.catalog, 'domestic')
    assert.deepEqual(catalog.records.imported.heat, { replies: 1 })
  } finally {
    if (existed) await writeFile(CATALOG_PATH, previous)
    else await rm(CATALOG_PATH, { force: true })
  }
})

test('skips a row missing url and keeps the valid row', async () => {
  const db = memoryDb()
  const bad = row('bad')
  delete bad.url
  writeCatalog(db, {
    updatedAt: '2026-05-01',
    records: {
      good: row('good', { title: 'kept' }),
      bad,
    },
  })
  const catalog = await readCatalog(db)
  assert.equal(catalog.updatedAt, '2026-05-01')
  assert.equal(catalog.records.good.title, 'kept')
  assert.equal(catalog.records.good.url, 'https://example.test/good')
  assert.equal(catalog.records.bad, undefined)
})

test('list query escapes like wildcards, filters catalog, and orders null dates last', () => {
  const db = memoryDb()
  writeCatalog(db, {
    updatedAt: '2026-04-08',
    records: {
      a: row('a', { catalog: 'domestic', title: 'plain', company: '100% Co', publishedAt: '2026-04-03', eligibility: 'china' }),
      b: row('b', { title: 'save 100% now', company: 'Acme', publishedAt: '2026-04-02' }),
      c: row('c', { title: 'undated', publishedAt: null }),
      d: row('d', { title: 'a_b role', publishedAt: '2026-04-01' }),
      e: row('e', { title: 'axb role', publishedAt: '2026-04-01' }),
      f: row('f', { title: '1000 widgets', publishedAt: '2026-04-04' }),
      g: row('g', { title: 'a\\b role', publishedAt: '2026-03-01' }),
    },
  })
  assert.deepEqual(queryRecords(db, { q: '', catalog: '' }).map((item) => item.id), ['f', 'a', 'b', 'd', 'e', 'g', 'c'])
  assert.deepEqual(queryRecords(db, { q: '100%', catalog: '' }).map((item) => item.id), ['a', 'b'])
  assert.deepEqual(queryRecords(db, { q: 'a_b', catalog: '' }).map((item) => item.id), ['d'])
  assert.deepEqual(queryRecords(db, { q: 'a\\b', catalog: '' }).map((item) => item.id), ['g'])
  assert.deepEqual(queryRecords(db, { q: '', catalog: 'jobs' }).map((item) => item.id), ['f', 'b', 'd', 'e', 'g', 'c'])
  assert.deepEqual(queryRecords(db, { q: 'plain', catalog: 'domestic' }).map((item) => item.id), ['a'])
})
