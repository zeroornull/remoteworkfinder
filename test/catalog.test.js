import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeCatalog } from '../src/lib/crawl/catalog.ts'

test('catalog keeps rows that this run did not see and refreshes lastSeen', () => {
  const previous = {
    updatedAt: '2026-12-06',
    records: {
      old: { id: 'old', title: 'stay' },
      seen: { id: 'seen', title: 'before', lastSeen: '2026-12-06' },
    },
  }
  const next = mergeCatalog(previous, [
    { id: 'seen', title: 'after' },
    { id: 'new', title: 'added' },
  ], '2026-12-07')
  assert.equal(next.updatedAt, '2026-12-07')
  assert.equal(next.records.old.title, 'stay')
  assert.equal(next.records.old.lastSeen, undefined)
  assert.equal(next.records.seen.title, 'after')
  assert.equal(next.records.seen.lastSeen, '2026-12-07')
  assert.equal(next.records.new.lastSeen, '2026-12-07')
})
