import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pull } from '../src/lib/crawl/sources/v2ex.ts'

const NODE = 'https://www.v2ex.com/api/nodes/show.json?name='
const TOPICS = 'https://www.v2ex.com/api/topics/show.json'

function topic(id, title, created, name, board) {
  return {
    id,
    title,
    content: `${title} 远程`,
    url: `https://www.v2ex.com/t/${id}`,
    replies: 4,
    created,
    member: { username: 'joywho' },
    node: { name, title: board },
  }
}

test('v2ex pages a node until a topic is older than 90 days', async () => {
  const urls = []
  const rows = await pull({
    today: '2026-12-07',
    pauseMs: 0,
    fetchText: async (url) => {
      urls.push(url)
      if (url === `${NODE}outsourcing`) return JSON.stringify({ name: 'outsourcing', title: '外包' })
      if (url === `${TOPICS}?id=1262280`) {
        return JSON.stringify([topic(1262280, 'listed', 1764900000, 'jobs', '酷工作')])
      }
      if (url === `${NODE}jobs`) return JSON.stringify({ name: 'jobs', title: '酷工作' })
      if (url === `${NODE}remote`) return JSON.stringify({ name: 'remote', title: '远程工作' })
      if (url === `${TOPICS}?node_name=outsourcing&page=1`) return '[]'
      if (url === `${TOPICS}?node_name=jobs&page=1`) {
        return JSON.stringify([topic(10, 'fresh', '2026-12-06', 'jobs', '酷工作')])
      }
      if (url === `${TOPICS}?node_name=jobs&page=2`) {
        return JSON.stringify([
          topic(20, '远程开发', '2026-12-01', 'jobs', '酷工作'),
          topic(21, '旧帖', '2026-01-01', 'jobs', '酷工作'),
        ])
      }
      if (url === `${TOPICS}?node_name=remote&page=1`) return '[]'
      throw new Error(`unexpected ${url}`)
    },
  })

  assert.equal(urls.includes(`${TOPICS}?node_name=outsourcing&page=1`), true)
  assert.equal(urls.includes(`${TOPICS}?node_name=jobs&page=3`), false)
  assert.deepEqual(rows.map((row) => row.upstreamId), ['10', '20'])
  assert.equal(rows[1].board, '酷工作')
  assert.equal(rows[1].credit, 'https://www.v2ex.com/go/jobs')
  assert.equal(rows[1].publishedAt, '2026-12-01')
  assert.deepEqual(rows[1].heat, { replies: 4 })
})

test('v2ex reads the html listing when the api repeats a page', async () => {
  const urls = []
  const rows = await pull({
    today: '2026-12-07',
    pauseMs: 0,
    fetchText: async (url) => {
      urls.push(url)
      if (url.endsWith('name=outsourcing')) return JSON.stringify({ name: 'outsourcing', title: '外包' })
      if (url.endsWith('id=1262280')) return JSON.stringify([])
      if (url.endsWith('name=jobs')) return JSON.stringify({ name: 'jobs', title: '酷工作' })
      if (url.endsWith('name=remote')) return JSON.stringify({ name: 'remote', title: '远程工作' })
      if (url.includes('node_name=outsourcing')) return JSON.stringify([topic(1, '远程甲', '2026-12-06', 'outsourcing', '外包')])
      if (url.includes('node_name=jobs') || url.includes('node_name=remote')) return '[]'
      if (url === 'https://www.v2ex.com/go/outsourcing?p=1') {
        return `<script type="application/ld+json">${JSON.stringify({
          mainEntity: {
            itemListElement: [
              { item: { url: 'https://www.v2ex.com/t/1', headline: '远程甲', datePublished: '2026-12-06', commentCount: 1, author: { name: 'a' } } },
              { item: { url: 'https://www.v2ex.com/t/9', headline: '远程乙', datePublished: '2026-11-01', commentCount: 2, author: { name: 'b' } } },
            ],
          },
        })}</script>`
      }
      if (url === 'https://www.v2ex.com/go/outsourcing?p=2') {
        return `<script type="application/ld+json">${JSON.stringify({
          mainEntity: {
            itemListElement: [
              { item: { url: 'https://www.v2ex.com/t/9', headline: '远程乙', datePublished: '2026-11-01', commentCount: 2, author: { name: 'b' } } },
              { item: { url: 'https://www.v2ex.com/t/8', headline: '远程旧', datePublished: '2026-01-01', commentCount: 0, author: { name: 'c' } } },
            ],
          },
        })}</script>`
      }
      throw new Error(`unexpected ${url}`)
    },
  })
  assert.equal(urls.includes('https://www.v2ex.com/go/outsourcing?p=3'), false)
  assert.deepEqual(rows.map((row) => row.upstreamId), ['1', '9'])
  assert.equal(rows[1].board, '外包')
  assert.equal(rows[1].heat.replies, 2)
})
