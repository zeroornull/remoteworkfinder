import { test } from 'node:test'
import assert from 'node:assert/strict'
import { projectUrls, pull } from '../src/lib/crawl/sources/oneforma.ts'

const SITEMAP = 'https://www.oneforma.com/job-sitemap.xml'

test('project urls keep job pages and drop the pager', () => {
  const urls = projectUrls(`<urlset>
    <url><loc>https://www.oneforma.com/projects/local-maps-search-evaluator/</loc></url>
    <url><loc>https://www.oneforma.com/projects/page/2/</loc></url>
    <url><loc>https://www.oneforma.com/projects/</loc></url>
  </urlset>`)
  assert.deepEqual(urls, ['https://www.oneforma.com/projects/local-maps-search-evaluator/'])
})

test('oneforma reads the sitemap when no urls are passed', async () => {
  const urls = []
  const rows = await pull({
    pauseMs: 0,
    fetchText: async (url) => {
      urls.push(url)
      if (url === SITEMAP) {
        return `<urlset>
          <url><loc>https://www.oneforma.com/projects/alpha/</loc></url>
          <url><loc>https://www.oneforma.com/projects/page/2/</loc></url>
          <url><loc>https://www.oneforma.com/projects/beta/</loc></url>
        </urlset>`
      }
      const id = url.includes('alpha') ? '1' : '2'
      return `<script>var context = {"wp_job_id":"${id}","marketing_title":"T","page_location":"${url}"};</script><span class="job-location-preview">China</span>`
    },
  })
  assert.deepEqual(urls, [
    SITEMAP,
    'https://www.oneforma.com/projects/alpha/',
    'https://www.oneforma.com/projects/beta/',
  ])
  assert.deepEqual(rows.map((row) => row.upstreamId), ['1', '2'])
})

test('explicit oneforma urls skip the sitemap', async () => {
  const urls = []
  await pull({
    pauseMs: 0,
    urls: ['https://www.oneforma.com/projects/alpha/'],
    fetchText: async (url) => {
      urls.push(url)
      return '<html></html>'
    },
  })
  assert.deepEqual(urls, ['https://www.oneforma.com/projects/alpha/'])
})
