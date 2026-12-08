// @ts-nocheck
import { boards, companyName } from '../boards.ts'
import { getText, sleep } from '../http.ts'
import { dateOnly, employment, plain, workplaceOf } from '../text.ts'

function periodOf(interval) {
  const text = String(interval || '').toLowerCase()
  if (text.includes('hour')) return 'hour'
  if (text.includes('year')) return 'year'
  if (text.includes('month')) return 'month'
  return null
}

function payOf(compensation) {
  const tiers = compensation?.compensationTiers
  if (!Array.isArray(tiers)) return null
  for (const tier of tiers) {
    for (const part of tier.components || []) {
      if (part.minValue == null && part.maxValue == null) continue
      return {
        min: part.minValue ?? null,
        max: part.maxValue ?? null,
        currency: part.currencyCode || null,
        period: periodOf(part.interval),
      }
    }
  }
  return null
}

export async function pull({ fetchText = getText, list = boards.ashby, pauseMs = 300 } = {}) {
  const jobs = []
  for (let i = 0; i < list.length; i += 1) {
    if (i && pauseMs) await sleep(pauseMs)
    const board = list[i]
    const data = JSON.parse(await fetchText(`https://api.ashbyhq.com/posting-api/job-board/${board}?includeCompensation=true`))
    for (const row of data.jobs || []) {
      if (row.isListed === false) continue
      jobs.push({
        source: 'ashby',
        catalog: 'jobs',
        board,
        upstreamId: row.id,
        title: row.title || '',
        company: companyName[board] || board,
        url: row.jobUrl,
        location: row.location || '',
        description: plain(row.descriptionPlain || ''),
        workplace: workplaceOf(row.workplaceType, row.isRemote),
        employment: employment(row.employmentType),
        pay: payOf(row.compensation),
        publishedAt: dateOnly(row.publishedAt),
        credit: row.jobUrl || null,
      })
    }
  }
  return jobs
}
