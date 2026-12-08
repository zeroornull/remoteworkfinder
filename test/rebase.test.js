import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pull } from '../src/lib/crawl/sources/rebase.ts'

const PAGE1 = 'https://api.github.com/repos/rebase-network/who-is-hiring/issues?state=open&sort=created&direction=desc&per_page=100&page=1'
const PAGE2 = 'https://api.github.com/repos/rebase-network/who-is-hiring/issues?state=open&sort=created&direction=desc&per_page=100&page=2'

function issue(number, createdAt) {
  return {
    number,
    title: `[远程] issue ${number} 8000元/月`,
    html_url: `https://github.com/rebase-network/who-is-hiring/issues/${number}`,
    user: { login: 'alice' },
    body: '正文',
    created_at: createdAt,
    comments: number,
  }
}

test('rebase keeps in-window issues from the boundary page and does not fetch the next one', async () => {
  const urls = []
  const rows = await pull({
    today: '2026-12-07',
    pauseMs: 0,
    fetchText: async (url, options) => {
      urls.push(url)
      assert.equal(options.accept, 'application/vnd.github+json')
      if (url === PAGE1) return JSON.stringify([issue(2000, '2026-12-01T00:00:00Z')])
      if (url === PAGE2) {
        return JSON.stringify([
          issue(1900, '2026-10-01T00:00:00Z'),
          issue(1, '2026-01-01T00:00:00Z'),
        ])
      }
      throw new Error(`unexpected ${url}`)
    },
  })
  assert.deepEqual(urls, [PAGE1, PAGE2])
  assert.deepEqual(rows.map((row) => row.upstreamId), ['2000', '1900'])
  assert.equal(rows[0].publishedAt, '2026-12-01')
  assert.equal(rows[1].publishedAt, '2026-10-01')
  assert.equal(rows[0].heat.comments, 2000)
  assert.equal(rows[0].pay.min, 8000)
})
