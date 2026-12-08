// @ts-nocheck
import { boards } from '../boards.ts'
import { getText, sleep } from '../http.ts'
import { rssItems } from '../rss.ts'
import { dateOnly, employment, plain } from '../text.ts'

function splitTitle(title) {
  const cut = title.indexOf(': ')
  if (cut <= 0) return { company: null, title }
  return { company: title.slice(0, cut), title: title.slice(cut + 2) }
}

export async function pull({ fetchText = getText, feeds = boards.wwr, pauseMs = 300 } = {}) {
  const seen = new Set()
  const jobs = []
  for (let i = 0; i < feeds.length; i += 1) {
    if (i && pauseMs) await sleep(pauseMs)
    const items = rssItems(await fetchText(feeds[i]))
    for (const item of items) {
      if (!item.link || seen.has(item.link)) continue
      seen.add(item.link)
      const split = splitTitle(item.title)
      jobs.push({
        source: 'wwr',
        catalog: 'jobs',
        board: null,
        upstreamId: item.link,
        title: split.title,
        company: split.company,
        url: item.link,
        location: item.region || item.country || '',
        sourceCategory: item.category,
        description: plain(item.description),
        workplace: 'remote',
        employment: employment(item.type),
        pay: null,
        publishedAt: dateOnly(item.pubDate),
        credit: 'https://weworkremotely.com/',
      })
    }
  }
  return jobs
}
