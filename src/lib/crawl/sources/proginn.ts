// @ts-nocheck
import vm from 'node:vm'
import { getText, sleep } from '../http.ts'
import { dateOnly, daysBetween, plain, shanghaiDate } from '../text.ts'
import { priceFromText } from '../pay.ts'

const LIST = 'https://job.proginn.com/'

function count(value) {
  if (value == null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function listUrl(page) {
  return page <= 1 ? 'https://job.proginn.com/' : `https://job.proginn.com/?page=${page}`
}

function tooOld(publishedAt, today) {
  if (!publishedAt) return false
  const age = daysBetween(publishedAt, today)
  return Number.isFinite(age) && age > 90
}

function readPage(html) {
  const match = /window\.__NUXT__\s*=\s*([\s\S]*?)<\/script>/i.exec(html)
  if (!match) throw new Error('proginn: missing __NUXT__ payload')
  const nuxt = vm.runInContext(match[1], vm.createContext({}), { timeout: 2000 })
  const root = nuxt?.data?.[0]
  const list = root?.dataList
  if (!Array.isArray(list)) throw new Error('proginn: missing dataList')
  return { list, page: root.page || {}, finished: root.finished === true }
}

function payOf(job, title, body) {
  const name = job.salaryName || ''
  if (typeof job.minSalary === 'number' && typeof job.maxSalary === 'number' && /K/i.test(name)) {
    return {
      min: job.minSalary * 1000,
      max: job.maxSalary * 1000,
      currency: 'CNY',
      period: name.includes('月') ? 'month' : null,
    }
  }
  return priceFromText(`${title} ${body}`)
}

function mapJob(job) {
  const title = job.title || ''
  const remoteLabel = /远程|remote|居家办公|\bwfh\b|work from home/i.test(job.workTypeName || '')
    ? job.workTypeName
    : ''
  const body = plain([job.description, job.skillDescription, remoteLabel].filter(Boolean).join('\n'))
  const applications = count(job.applicationCount)
  return {
    source: 'proginn',
    catalog: 'domestic',
    board: '兼职招聘',
    upstreamId: String(job.hashId || job.id),
    title,
    company: job.companyInfo?.name || job.companyInfo?.shortName || job.ownerInfo?.nickname || null,
    url: job.link,
    location: '',
    description: body,
    workplace: 'unknown',
    employment: null,
    pay: payOf(job, title, body),
    publishedAt: dateOnly(job.createdAt),
    credit: LIST,
    heat: applications == null ? null : { applicationCount: applications },
  }
}

export async function pull({ fetchText = getText, today, pauseMs = 300 } = {}) {
  const day = today || shanghaiDate()
  const jobs = []
  const seen = new Set()
  let page = 1
  while (page <= 100) {
    if (page > 1 && pauseMs) await sleep(pauseMs)
    const { list, page: info, finished } = readPage(await fetchText(listUrl(page)))
    if (!list.length) break
    let fresh = 0
    let crossed = false
    for (const job of list) {
      const id = String(job.hashId || job.id)
      if (seen.has(id)) continue
      seen.add(id)
      fresh += 1
      const mapped = mapJob(job)
      mapped.credit = listUrl(page)
      if (tooOld(mapped.publishedAt, day)) crossed = true
      else jobs.push(mapped)
    }
    const current = Number(info.current) || page
    const pageSize = Number(info.pageSize) || list.length
    const total = Number(info.total)
    const known = info.current != null || Number.isFinite(total)
    const done = fresh === 0 || crossed || !known || finished
      || (Number.isFinite(total) && current * pageSize >= total)
      || list.length < pageSize
    if (done) break
    page += 1
  }
  return jobs
}
