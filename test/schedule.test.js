import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shouldCatchUp } from '../src/lib/server/schedule.ts'

const now = Date.parse('2026-04-08T12:00:00.000Z')

test('missing last success catches up', () => {
  assert.equal(shouldCatchUp(null, now), true)
})

test('success older than twenty hours catches up', () => {
  const last = new Date(now - 21 * 60 * 60 * 1000).toISOString()
  assert.equal(shouldCatchUp(last, now), true)
})

test('recent success does not catch up', () => {
  const last = new Date(now - 60 * 60 * 1000).toISOString()
  assert.equal(shouldCatchUp(last, now), false)
})

test('unparsable last success catches up', () => {
  assert.equal(shouldCatchUp('not-a-date', now), true)
})
