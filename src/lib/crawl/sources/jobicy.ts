// @ts-nocheck
import { getText, sleep } from '../http.ts'
import { dateOnly, daysBetween, employment, plain, shanghaiDate } from '../text.ts'

function num(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() && Number.isFinite(Number(value))) return Number(value)
  return null
}

function payOf(job) {
  const min = num(job.salaryMin)
  const max = num(job.salaryMax)
  if (min == null && max == null) return null
  const period = String(job.salaryPeriod || '').toLowerCase()
  return {
    min,
    max,
    currency: job.salaryCurrency || null,
    period: period.includes('hour') ? 'hour' : period.includes('year') ? 'year' : period.includes('month') ? 'month' : null,
  }
}

const FEEDS = [
  'https://jobicy.com/api/v2/remote-jobs?count=50',
  'https://jobicy.com/api/v2/remote-jobs?count=50&geo=china',
  'https://jobicy.com/api/v2/remote-jobs?count=50&geo=hong-kong',
]

function mapJob(job) {
  return {
    source: 'jobicy',
    catalog: 'jobs',
    board: null,
    upstreamId: String(job.id ?? ''),
    title: job.jobTitle || '',
    company: job.companyName || '',
    url: String(job.url || '').split('#')[0].split('?')[0],
    location: job.jobGeo || '',
    description: plain(job.jobDescription || job.jobExcerpt || ''),
    workplace: 'remote',
    employment: employment(Array.isArray(job.jobType) ? job.jobType[0] : job.jobType),
    pay: payOf(job),
    publishedAt: dateOnly(job.pubDate),
    credit: 'https://jobicy.com/',
  }
}

function tooOld(publishedAt, today) {
  if (!publishedAt) return false
  const age = daysBetween(publishedAt, today)
  return Number.isFinite(age) && age > 90
}

function withCursor(start, cursor) {
  const url = new URL(start)
  url.searchParams.set('cursor', cursor)
  return url.toString()
}

/** `page` is ignored. Follow `nextCursor` on each feed until a job is older than 90 days. */
export async function pull({ fetchText = getText, today, pauseMs = 300, feeds = FEEDS } = {}) {
  const day = today || shanghaiDate()
  const jobs = []
  const seen = new Set()
  for (let i = 0; i < feeds.length; i += 1) {
    let url = feeds[i]
    for (let page = 0; page < 800 && url; page += 1) {
      if ((i || page) && pauseMs) await sleep(pauseMs)
      const data = JSON.parse(await fetchText(url))
      let fresh = 0
      let crossed = false
      for (const job of data.jobs || []) {
        const id = String(job.id ?? '')
        if (!id || seen.has(id)) continue
        seen.add(id)
        fresh += 1
        const mapped = mapJob(job)
        if (tooOld(mapped.publishedAt, day)) crossed = true
        else jobs.push(mapped)
      }
      if (fresh === 0 || crossed || !data.nextCursor) break
      url = withCursor(feeds[i], data.nextCursor)
    }
  }
  return jobs
}
