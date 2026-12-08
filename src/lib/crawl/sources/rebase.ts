// @ts-nocheck
import { getText, sleep } from '../http.ts'
import { dateOnly, daysBetween, plain, shanghaiDate } from '../text.ts'
import { priceFromText } from '../pay.ts'

const WINDOW_DAYS = 90

function listUrl(page) {
  return `https://api.github.com/repos/rebase-network/who-is-hiring/issues?state=open&sort=created&direction=desc&per_page=100&page=${page}`
}

function tooOld(publishedAt, today) {
  if (!publishedAt) return false
  const age = daysBetween(publishedAt, today)
  return Number.isFinite(age) && age > WINDOW_DAYS
}

function mapIssue(issue) {
  const body = plain(issue.body || '')
  const title = issue.title || ''
  return {
    source: 'rebase',
    catalog: 'domestic',
    board: 'rebase-network/who-is-hiring',
    upstreamId: String(issue.number),
    title,
    company: issue.user?.login || null,
    url: issue.html_url,
    location: '',
    description: body,
    workplace: 'unknown',
    employment: null,
    pay: priceFromText(`${title} ${body}`),
    publishedAt: dateOnly(issue.created_at),
    credit: 'https://github.com/rebase-network/who-is-hiring',
    heat: { comments: issue.comments ?? null },
  }
}

export async function pull({ fetchText = getText, today, pauseMs = 300 } = {}) {
  const day = today || shanghaiDate()
  const jobs = []
  const seen = new Set()
  let page = 1
  while (true) {
    if (page > 1 && pauseMs) await sleep(pauseMs)
    const text = await fetchText(listUrl(page), { accept: 'application/vnd.github+json' })
    const issues = JSON.parse(text)
    if (!Array.isArray(issues) || issues.length === 0) break
    let crossed = false
    let repeated = false
    for (const issue of issues) {
      const id = String(issue.number)
      if (seen.has(id)) {
        repeated = true
        continue
      }
      seen.add(id)
      const job = mapIssue(issue)
      if (tooOld(job.publishedAt, day)) crossed = true
      else jobs.push(job)
    }
    if (crossed || repeated) break
    page += 1
  }
  return jobs
}
