// @ts-nocheck
import { boards, companyName } from '../boards.ts'
import { getText, sleep } from '../http.ts'
import { dateOnly, employment, plain, workplaceOf } from '../text.ts'

export async function pull({ fetchText = getText, list = boards.lever, pauseMs = 300 } = {}) {
  const jobs = []
  for (let i = 0; i < list.length; i += 1) {
    if (i && pauseMs) await sleep(pauseMs)
    const board = list[i]
    const rows = JSON.parse(await fetchText(`https://api.lever.co/v0/postings/${board}?mode=json`))
    for (const row of rows) {
      jobs.push({
        source: 'lever',
        catalog: 'jobs',
        board,
        upstreamId: row.id,
        title: row.text || '',
        company: companyName[board] || board,
        url: row.hostedUrl,
        location: row.categories?.location || '',
        description: plain(row.descriptionPlain || ''),
        workplace: workplaceOf(row.workplaceType),
        employment: employment(row.categories?.commitment),
        pay: null,
        publishedAt: dateOnly(row.createdAt),
        credit: row.hostedUrl || null,
      })
    }
  }
  return jobs
}
