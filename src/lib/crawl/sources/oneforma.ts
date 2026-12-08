// @ts-nocheck
import { getText, sleep } from '../http.ts'
import { decode, plain } from '../text.ts'

export function parseOneforma(html, pageUrl) {
  const found = /var\s+context\s*=\s*(\{[\s\S]*?\});/.exec(html)
  if (!found) return null
  const data = JSON.parse(found[1])
  if (data.wp_job_id == null || data.wp_job_id === '') return null
  return {
    source: 'oneforma',
    catalog: 'jobs',
    board: 'oneforma',
    upstreamId: String(data.wp_job_id),
    title: data.marketing_title || '',
    company: 'OneForma',
    url: data.page_location || pageUrl,
    location: decode((/<span class="job-location-preview">([^<]*)<\/span>/i.exec(html)?.[1] || '')).replace(/\s+/g, ' ').trim(),
    sourceCategory: data.marketing_title || '',
    description: plain(html).slice(0, 20000),
    workplace: 'remote',
    employment: 'contract',
    pay: null,
    publishedAt: null,
    credit: data.page_location || pageUrl,
  }
}

const SITEMAP = 'https://www.oneforma.com/job-sitemap.xml'

export function projectUrls(xml) {
  return [...String(xml).matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((match) => match[1].trim())
    .filter((url) => /^https:\/\/www\.oneforma\.com\/projects\/[^/]+\/$/.test(url))
}

/** Pass project page URLs, or omit them to read job-sitemap.xml. */
export async function pull({ fetchText = getText, urls = [], pauseMs = 300 } = {}) {
  const list = urls.length ? urls : projectUrls(await fetchText(SITEMAP))
  const jobs = []
  for (let i = 0; i < list.length; i += 1) {
    if (i && pauseMs) await sleep(pauseMs)
    const job = parseOneforma(await fetchText(list[i]), list[i])
    if (job) jobs.push(job)
  }
  return jobs
}
