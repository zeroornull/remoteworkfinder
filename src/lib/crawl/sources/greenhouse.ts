// @ts-nocheck
import { boards, companyName } from '../boards.ts'
import { getText, sleep } from '../http.ts'
import { dateOnly, plain, workplaceOf } from '../text.ts'

export async function pull({ fetchText = getText, list = boards.greenhouse, pauseMs = 300 } = {}) {
  const jobs = []
  for (let i = 0; i < list.length; i += 1) {
    if (i && pauseMs) await sleep(pauseMs)
    const board = list[i]
    const data = JSON.parse(await fetchText(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`))
    for (const row of data.jobs || []) {
      const location = row.location?.name || ''
      jobs.push({
        source: 'greenhouse',
        catalog: 'jobs',
        board,
        upstreamId: String(row.id),
        title: row.title || '',
        company: row.company_name || companyName[board] || board,
        url: row.absolute_url,
        location,
        description: plain(row.content || ''),
        workplace: workplaceOf(location),
        employment: null,
        pay: null,
        publishedAt: dateOnly(row.first_published || row.updated_at),
        credit: row.absolute_url || null,
      })
    }
  }
  return jobs
}
