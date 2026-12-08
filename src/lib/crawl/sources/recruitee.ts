// @ts-nocheck
import { boards, companyName } from '../boards.ts'
import { getText, sleep } from '../http.ts'
import { dateOnly, employment, plain } from '../text.ts'

function workplace(row) {
  if (row.remote) return 'remote'
  if (row.hybrid) return 'hybrid'
  if (row.on_site) return 'onsite'
  return 'unknown'
}

function payOf(salary) {
  if (!salary) return null
  const min = typeof salary.min === 'number' ? salary.min : null
  const max = typeof salary.max === 'number' ? salary.max : null
  if (min == null && max == null) return null
  const period = String(salary.period || '').toLowerCase()
  return {
    min,
    max,
    currency: salary.currency || null,
    period: period.includes('hour') ? 'hour' : period.includes('year') ? 'year' : period.includes('month') ? 'month' : null,
  }
}

export async function pull({ fetchText = getText, list = boards.recruitee, pauseMs = 300 } = {}) {
  const jobs = []
  for (let i = 0; i < list.length; i += 1) {
    if (i && pauseMs) await sleep(pauseMs)
    const board = list[i]
    const data = JSON.parse(await fetchText(`https://${board}.recruitee.com/api/offers/`))
    for (const row of data.offers || []) {
      jobs.push({
        source: 'recruitee',
        catalog: 'jobs',
        board,
        upstreamId: String(row.id),
        title: row.title || '',
        company: row.company_name || companyName[board] || board,
        url: row.careers_url,
        location: row.location || '',
        description: plain(`${row.description || ''} ${row.requirements || ''}`),
        workplace: workplace(row),
        employment: employment(row.employment_type_code),
        pay: payOf(row.salary),
        publishedAt: dateOnly(row.published_at),
        credit: row.careers_url || null,
      })
    }
  }
  return jobs
}
