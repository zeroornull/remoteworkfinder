import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pull } from '../src/lib/crawl/sources/jobicy.ts'

function job(id, geo) {
  return {
    id,
    url: `https://jobicy.com/jobs/${id}-role`,
    jobTitle: 'Engineer',
    companyName: 'Acme',
    jobGeo: geo,
    jobType: ['Full-Time'],
    pubDate: '2026-12-01T00:00:00Z',
  }
}

test('jobicy unions the china and hong kong feeds and drops duplicate ids', async () => {
  const urls = []
  const rows = await pull({
    pauseMs: 0,
    feeds: [
      'https://jobicy.test/latest',
      'https://jobicy.test/china',
      'https://jobicy.test/hong-kong',
    ],
    fetchText: async (url) => {
      urls.push(url)
      if (url.endsWith('/china')) return JSON.stringify({ jobs: [job(2, 'China'), job(1, 'China')] })
      if (url.endsWith('/hong-kong')) return JSON.stringify({ jobs: [job(2, 'Hong Kong'), job(3, 'Hong Kong')] })
      return JSON.stringify({ jobs: [job(1, 'Anywhere'), job(4, 'USA')] })
    },
  })
  assert.deepEqual(urls, [
    'https://jobicy.test/latest',
    'https://jobicy.test/china',
    'https://jobicy.test/hong-kong',
  ])
  assert.deepEqual(rows.map((row) => row.upstreamId), ['1', '4', '2', '3'])
  assert.equal(rows[0].location, 'Anywhere')
  assert.equal(rows[2].location, 'China')
})

test('jobicy follows cursor until a job is older than 90 days', async () => {
  const urls = []
  const rows = await pull({
    today: '2026-12-07',
    pauseMs: 0,
    feeds: ['https://jobicy.test/latest'],
    fetchText: async (url) => {
      urls.push(url)
      if (!url.includes('cursor=')) {
        return JSON.stringify({ jobs: [job(1, 'China')], nextCursor: 'abc' })
      }
      if (url.includes('cursor=abc')) {
        return JSON.stringify({
          jobs: [
            { ...job(2, 'Hong Kong'), pubDate: '2026-11-01T00:00:00Z' },
            { ...job(3, 'China'), pubDate: '2026-01-01T00:00:00Z' },
          ],
          nextCursor: 'def',
        })
      }
      throw new Error(url)
    },
  })
  assert.equal(urls.length, 2)
  assert.deepEqual(rows.map((row) => row.upstreamId), ['1', '2'])
})
