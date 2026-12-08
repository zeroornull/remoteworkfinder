import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import Database from 'better-sqlite3'
import { ensureSchema } from '../src/lib/server/db/client.ts'
import { catalogUpdatedAt, listGuideJobs, queryRecords, readCatalog, writeCatalog } from '../src/lib/server/db/catalog.ts'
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

test('category filter keeps matching slugs and drops unknown ones', () => {
  const db = memoryDb()
  writeCatalog(db, {
    updatedAt: '2026-06-01',
    records: {
      a: row('a', { category: 'design', publishedAt: '2026-06-02', title: 'poster' }),
      b: row('b', { category: 'writing', publishedAt: '2026-06-03', title: 'essay' }),
      c: row('c', { category: 'dev', publishedAt: '2026-06-01', title: 'code' }),
      d: row('d', { category: null, publishedAt: '2026-06-04', title: 'misc' }),
    },
  })
  assert.deepEqual(queryRecords(db, { q: '', catalog: '', category: 'design' }).map((item) => item.id), ['a'])
  assert.deepEqual(queryRecords(db, { q: '', catalog: '', category: 'writing,design' }).map((item) => item.id), ['b', 'a'])
  assert.deepEqual(queryRecords(db, { q: '', catalog: '', category: 'nope' }), [])
  assert.deepEqual(queryRecords(db, { q: '', catalog: '', category: 'nope,writing' }).map((item) => item.id), ['b'])
  const unfiltered = ['d', 'b', 'a', 'c']
  assert.deepEqual(queryRecords(db, { q: '', catalog: '' }).map((item) => item.id), unfiltered)
  assert.deepEqual(queryRecords(db, { q: '', catalog: '', category: '' }).map((item) => item.id), unfiltered)
})

test('listGuideJobs counts past the limit, orders null dates last, and ignores other catalogs', () => {
  const db = memoryDb()
  const records = {}
  for (let i = 0; i < 4; i++) {
    records[`j${i}`] = row(`j${i}`, { catalog: 'jobs', category: 'dev', publishedAt: `2026-01-0${i + 1}` })
  }
  records.nullDate = row('nullDate', { catalog: 'jobs', category: 'dev', publishedAt: null })
  records.other = row('other', { catalog: 'domestic', category: 'dev', publishedAt: '2026-12-01' })
  records.design = row('design', { catalog: 'jobs', category: 'design', publishedAt: '2026-12-02' })
  writeCatalog(db, { updatedAt: '2026-06-02', records })
  const all = listGuideJobs(db, { categories: ['dev'], catalog: 'jobs', limit: 10 })
  assert.equal(all.total, 5)
  assert.deepEqual(all.rows.map((item) => item.id), ['j3', 'j2', 'j1', 'j0', 'nullDate'])
  const page = listGuideJobs(db, { categories: ['dev'], catalog: 'jobs', limit: 2 })
  assert.equal(page.total, 5)
  assert.deepEqual(page.rows.map((item) => item.id), ['j3', 'j2'])
  assert.equal(page.rows[0].title, 'j3')
  assert.equal(page.rows[0].url, 'https://example.test/j3')
  const uncapped = listGuideJobs(db, { categories: ['dev'], catalog: 'jobs', limit: 0 })
  assert.equal(uncapped.total, 5)
  assert.deepEqual(uncapped.rows, [])
  assert.deepEqual(listGuideJobs(db, { categories: ['nope'], catalog: 'jobs', limit: 10 }), { rows: [], total: 0 })
  assert.deepEqual(listGuideJobs(db, { categories: [], catalog: 'jobs', limit: 10 }), { rows: [], total: 0 })
  assert.deepEqual(listGuideJobs(db, { categories: ['dev'], catalog: 'side', limit: 10 }), { rows: [], total: 0 })
  const domestic = listGuideJobs(db, { categories: ['dev'], catalog: 'domestic', limit: 10 })
  assert.equal(domestic.total, 1)
  assert.equal(domestic.rows[0].id, 'other')
})

test('catalogUpdatedAt reads the stamp writeCatalog stored', () => {
  const db = memoryDb()
  assert.equal(catalogUpdatedAt(db), null)
  writeCatalog(db, { updatedAt: '2026-07-01', records: {} })
  assert.equal(catalogUpdatedAt(db), '2026-07-01')
})
