// @ts-nocheck
import { getText, sleep } from '../http.ts'
import { dateOnly, daysBetween, plain, shanghaiDate } from '../text.ts'
import { priceFromText } from '../pay.ts'

const WINDOW_DAYS = 90

function listUrl(page) {
  return `https://svc.eleduck.com/api/v1/posts?category=5&sort=-published_at&page=${page}`
}

function tooOld(publishedAt, today) {
  if (!publishedAt) return false
  const age = daysBetween(publishedAt, today)
  return Number.isFinite(age) && age > WINDOW_DAYS
}

function mapPost(post, credit) {
  const title = post.full_title || post.title || ''
  const body = plain(post.summary || '')
  const comments = post.comments_count
  const views = post.views_count
  return {
    source: 'eleduck',
    catalog: 'domestic',
    board: '社区帖子招聘',
    upstreamId: String(post.id),
    title,
    company: post.user?.nickname || null,
    url: `https://eleduck.com/posts/${post.id}`,
    location: '',
    description: body,
    workplace: 'unknown',
    employment: null,
    pay: priceFromText(`${title} ${body}`),
    publishedAt: dateOnly(post.published_at),
    credit,
    heat: comments == null && views == null ? null : {
      comments: comments ?? null,
      views: views ?? null,
    },
  }
}

/** Newest first. Stop once a post is outside the 90-day window; older pages are not requested. */
export async function pull({ fetchText = getText, today, pauseMs = 300 } = {}) {
  const day = today || shanghaiDate()
  const jobs = []
  const seen = new Set()
  let page = 1
  let totalPages = Infinity
  while (page <= totalPages) {
    if (page > 1 && pauseMs) await sleep(pauseMs)
    const data = JSON.parse(await fetchText(listUrl(page)))
    const posts = data.posts || []
    if (!posts.length) break
    if (Number.isInteger(data.pager?.total_pages)) totalPages = data.pager.total_pages
    let fresh = 0
    let crossed = false
    for (const post of posts) {
      const id = String(post.id)
      if (seen.has(id)) continue
      seen.add(id)
      fresh += 1
      const job = mapPost(post, listUrl(page))
      if (tooOld(job.publishedAt, day)) crossed = true
      else jobs.push(job)
    }
    if (fresh === 0 || crossed || !data.pager?.next_page) break
    page += 1
  }
  return jobs
}
