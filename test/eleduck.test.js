import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pull } from '../src/lib/crawl/sources/eleduck.ts'
import { normalize } from '../src/lib/crawl/normalize.ts'

const PAGE1 = 'https://svc.eleduck.com/api/v1/posts?category=5&sort=-published_at&page=1'
const PAGE2 = 'https://svc.eleduck.com/api/v1/posts?category=5&sort=-published_at&page=2'
const SENTENCE = '紫藤只出现在正文里的资格句'

function post(id, summary, publishedAt) {
  return {
    id,
    title: id,
    full_title: id,
    summary,
    published_at: publishedAt,
    comments_count: 3,
    views_count: 40,
    category: { id: 5, name: '社区帖子招聘' },
    user: { nickname: '001' },
  }
}

function body(posts, pager) {
  return JSON.stringify({ posts, pager })
}

test('eleduck walks pages until a post is older than 90 days', async () => {
  const urls = []
  const rows = await pull({
    today: '2026-12-07',
    pauseMs: 0,
    fetchText: async (url) => {
      urls.push(url)
      if (url === PAGE1) {
        return body([
          post('74f8Qb', `${SENTENCE}。长期远程兼职，700～900元/天。`, '2026-12-06T14:22:44.734+08:00'),
          post('local01', '需要每天到公司坐班。', '2026-12-05T08:00:00.000+08:00'),
        ], { total_pages: 3, current_page: 1, next_page: 2 })
      }
      if (url === PAGE2) {
        return body([
          post('mid', '远程办公。', '2026-11-01T00:00:00.000+08:00'),
          post('old', '远程办公。', '2026-01-01T00:00:00.000+08:00'),
        ], { total_pages: 3, current_page: 2, next_page: 3 })
      }
      throw new Error(`unexpected ${url}`)
    },
  })
  assert.deepEqual(urls, [PAGE1, PAGE2])
  assert.deepEqual(rows.map((row) => row.upstreamId), ['74f8Qb', 'local01', 'mid'])

  const remote = rows[0]
  assert.equal(remote.url, 'https://eleduck.com/posts/74f8Qb')
  assert.equal(remote.publishedAt, '2026-12-06')
  assert.deepEqual(remote.heat, { comments: 3, views: 40 })
  const kept = normalize(remote, { today: '2026-12-07' })
  assert.equal(kept.keep, true)
  assert.equal(kept.record.id, 'eleduck-74f8Qb')
  assert.equal(JSON.stringify(kept.record).includes(SENTENCE), false)
  const dropped = normalize(rows[1], { today: '2026-12-07' })
  assert.equal(dropped.keep, false)
  assert.equal(dropped.record.reason, 'not-remote')
})
