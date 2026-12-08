import { test } from 'node:test'
import assert from 'node:assert/strict'
import { httpUrl } from '../src/lib/safe-url.ts'

test('keeps http(s) and rejects script and data URLs', () => {
  assert.equal(httpUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1')
  assert.equal(httpUrl('http://example.com'), 'http://example.com')
  assert.equal(httpUrl('javascript:alert(1)'), null)
  assert.equal(httpUrl('data:text/html,hi'), null)
  assert.equal(httpUrl('JAVASCRIPT:alert(1)'), null)
})
