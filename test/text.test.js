import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decode, workplaceOf } from '../src/lib/crawl/text.ts'

test('remote wins over optional on-site, and an illegal code point stays literal', () => {
  assert.equal(workplaceOf('Remote, on-site optional'), 'remote')
  assert.equal(workplaceOf('on-site'), 'onsite')
  assert.equal(decode('&#x110000;'), '&#x110000;')
})
