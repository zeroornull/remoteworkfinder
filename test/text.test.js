import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dateOnly, decode, shanghaiClock, shanghaiStamp, workplaceOf } from '../src/lib/crawl/text.ts'

test('remote wins over optional on-site, and an illegal code point stays literal', () => {
  assert.equal(workplaceOf('Remote, on-site optional'), 'remote')
  assert.equal(workplaceOf('on-site'), 'onsite')
  assert.equal(decode('&#x110000;'), '&#x110000;')
})

test('calendar dates follow Asia/Shanghai and bare dates stay put', () => {
  assert.equal(dateOnly('2026-12-08T16:00:00.000Z'), '2026-12-09')
  assert.equal(dateOnly('2026-12-08T15:59:59.000Z'), '2026-12-08')
  assert.equal(dateOnly('2026-12-08'), '2026-12-08')
  assert.equal(shanghaiStamp(new Date('2026-12-08T16:00:00.000Z')), '2026-12-09T00:00:00+08:00')
  assert.equal(shanghaiClock('2026-12-08T16:00:00.000Z'), '2026-12-09 00:00:00')
  assert.equal(shanghaiClock('2026-12-09T00:00:00+08:00'), '2026-12-09 00:00:00')
  assert.equal(shanghaiClock(''), '')
  assert.equal(shanghaiClock(null), '')
})
