// @ts-nocheck
import { getText, sleep } from '../http.ts'
import { dateOnly, daysBetween, plain, shanghaiDate } from '../text.ts'
import { priceFromText } from '../pay.ts'

const WINDOW_DAYS = 90
const TOPIC_ID = 1262280
const API = 'https://www.v2ex.com/api'

function topicsUrl(name, page) {
  return `${API}/topics/show.json?node_name=${encodeURIComponent(name)}&page=${page}`
}

function nodeUrl(name) {
  return `${API}/nodes/show.json?name=${encodeURIComponent(name)}`
}

function tooOld(publishedAt, today) {
  if (!publishedAt) return false
  const age = daysBetween(publishedAt, today)
  return Number.isFinite(age) && age > WINDOW_DAYS
}

function notFound(error) {
  return /\b404\b/.test(String(error?.message || error))
}

async function readJson(fetchText, url) {
  return JSON.parse(await fetchText(url))
}

async function showNode(fetchText, name) {
  try {
    const node = await readJson(fetchText, nodeUrl(name))
    if (!node || node.name !== name) return null
    return node
  } catch (error) {
    if (notFound(error)) return null
    throw error
  }
}

function mapTopic(topic, name, board) {
  const body = plain(topic.content || '')
  const title = topic.title || ''
  return {
    source: 'v2ex',
    catalog: 'domestic',
    board: topic.node?.title || board || name,
    upstreamId: String(topic.id),
    title,
    company: topic.member?.username || null,
    url: topic.url,
    location: '',
    description: body,
    workplace: 'unknown',
    employment: null,
    pay: priceFromText(`${title} ${body}`),
    publishedAt: dateOnly(topic.created),
    credit: `https://www.v2ex.com/go/${name}`,
    heat: { replies: topic.replies ?? null },
  }
}

async function nodeNames(fetchText) {
  const names = []
  const boards = new Map()
  const add = (name, title) => {
    if (!name || names.includes(name)) return
    names.push(name)
    if (title) boards.set(name, title)
  }

  const outsourcing = await showNode(fetchText, 'outsourcing')
  if (outsourcing) add(outsourcing.name, outsourcing.title)

  try {
    const topic = await readJson(fetchText, `${API}/topics/show.json?id=${TOPIC_ID}`)
    const node = Array.isArray(topic) ? topic[0]?.node : topic?.node
    if (node?.name) add(node.name, node.title)
  } catch (error) {
    if (!notFound(error)) throw error
  }

  const jobs = await showNode(fetchText, 'jobs')
  if (jobs?.title === '酷工作') add(jobs.name, jobs.title)

  const remote = await showNode(fetchText, 'remote')
  if (remote?.title === '远程工作') add(remote.name, remote.title)

  return { names, boards }
}

function listingTopics(html) {
  const match = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)
  if (!match) return []
  let data
  try {
    data = JSON.parse(match[1])
  } catch {
    return []
  }
  const items = data?.mainEntity?.itemListElement || []
  return items.map((entry) => {
    const item = entry.item || {}
    const url = item.url || ''
    return {
      id: url.split('/t/')[1],
      title: item.headline || '',
      content: item.headline || '',
      url,
      replies: item.commentCount ?? null,
      created: item.datePublished,
      member: { username: item.author?.name || null },
    }
  }).filter((topic) => topic.id)
}

async function walkListing({ fetchText, name, board, today, pauseMs, seen, jobs }) {
  for (let page = 1; page <= 30; page += 1) {
    if (pauseMs) await sleep(pauseMs)
    const topics = listingTopics(await fetchText(`https://www.v2ex.com/go/${encodeURIComponent(name)}?p=${page}`))
    if (!topics.length) break
    let fresh = 0
    let crossed = false
    for (const topic of topics) {
      const id = String(topic.id)
      if (seen.has(id)) continue
      seen.add(id)
      fresh += 1
      const job = mapTopic(topic, name, board)
      if (tooOld(job.publishedAt, today)) crossed = true
      else jobs.push(job)
    }
    if (fresh === 0 || crossed) break
  }
}

/** Newest first. Stop on an empty page, a repeated topic id, or a post outside 90 days. */
export async function pull({ fetchText = getText, today, pauseMs = 300 } = {}) {
  const day = today || shanghaiDate()
  const { names, boards } = await nodeNames(fetchText)
  const jobs = []
  const seen = new Set()

  for (const name of names) {
    let page = 1
    let apiRepeated = false
    while (page < 100) {
      if (page > 1 && pauseMs) await sleep(pauseMs)
      const rows = await readJson(fetchText, topicsUrl(name, page))
      if (!Array.isArray(rows) || rows.length === 0) break
      let repeated = false
      let crossed = false
      for (const topic of rows) {
        const id = String(topic.id)
        if (seen.has(id)) {
          repeated = true
          continue
        }
        seen.add(id)
        const job = mapTopic(topic, name, boards.get(name))
        if (tooOld(job.publishedAt, day)) crossed = true
        else jobs.push(job)
      }
      if (crossed) break
      if (repeated) {
        apiRepeated = true
        break
      }
      page += 1
    }
    if (apiRepeated) {
      await walkListing({
        fetchText,
        name,
        board: boards.get(name),
        today: day,
        pauseMs,
        seen,
        jobs,
      })
    }
  }
  return jobs
}
