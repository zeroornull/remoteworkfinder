import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pull } from '../src/lib/crawl/sources/proginn.ts'
import { normalize } from '../src/lib/crawl/normalize.ts'

const SENTENCE = '月结薪资通过专属对账口令核对'

function page(jobs, info = null, finished = false) {
  const root = { dataList: jobs }
  if (info) {
    root.page = info
    root.finished = finished
  }
  const payload = { data: [root] }
  return `<script>window.__NUXT__=(function(){return ${JSON.stringify(payload)}})();</script>`
}

const remoteJob = {
  id: 25258,
  hashId: '5af3107aa2aa',
  title: 'Python工程师',
  description: `<p>远程办公。${SENTENCE}。</p>`,
  skillDescription: '',
  link: 'https://job.proginn.com/d/5af3107aa2aa',
  createdAt: 1796626738,
  workTypeName: '远程',
  salaryName: '￥1-6K/月',
  minSalary: 1,
  maxSalary: 6,
  companyInfo: { name: '杭州势然网络科技有限公司', shortName: '程序员客栈' },
  applicationCount: '1',
}

const onsiteJob = {
  id: 25001,
  hashId: '5af3107aa200',
  title: '驻场Java开发',
  description: '到杭州办公室坐班，不接受居家。',
  link: 'https://job.proginn.com/d/5af3107aa200',
  createdAt: 1796626738,
  workTypeName: '驻场',
  companyInfo: { name: '杭州势然网络科技有限公司', shortName: '程序员客栈' },
  applicationCount: 0,
}

test('proginn maps the nuxt list and keeps a remote hiring', async () => {
  const rows = await pull({
    fetchText: async (url) => {
      assert.equal(url, 'https://job.proginn.com/')
      return page([remoteJob, onsiteJob])
    },
  })
  assert.equal(rows.length, 2)
  const remote = rows[0]
  assert.equal(remote.upstreamId, '5af3107aa2aa')
  assert.equal(remote.url, 'https://job.proginn.com/d/5af3107aa2aa')
  assert.equal(remote.publishedAt, '2026-12-07')
  assert.equal(remote.company, '杭州势然网络科技有限公司')
  assert.equal(remote.board, '兼职招聘')
  assert.equal(remote.credit, 'https://job.proginn.com/')
  assert.deepEqual(remote.pay, { min: 1000, max: 6000, currency: 'CNY', period: 'month' })
  const kept = normalize(remote, { today: '2026-12-07' })
  assert.equal(kept.keep, true)
  assert.equal(kept.record.id, 'proginn-5af3107aa2aa')
  assert.equal(JSON.stringify(kept.record).includes(SENTENCE), false)
  const dropped = normalize(rows[1], { today: '2026-12-07' })
  assert.equal(dropped.keep, false)
  assert.equal(dropped.record.reason, 'not-remote')
})

test('proginn walks ?page= until the list ends', async () => {
  const urls = []
  const job = (hashId) => ({
    hashId,
    title: '工程师',
    description: '远程办公',
    link: `https://job.proginn.com/d/${hashId}`,
    createdAt: 1796626738,
    applicationCount: 0,
  })
  const rows = await pull({
    today: '2026-12-07',
    pauseMs: 0,
    fetchText: async (url) => {
      urls.push(url)
      if (url === 'https://job.proginn.com/') {
        return page([job('a')], { current: 1, pageSize: 1, total: 2 }, false)
      }
      if (url === 'https://job.proginn.com/?page=2') {
        return page([job('b')], { current: 2, pageSize: 1, total: 2 }, true)
      }
      throw new Error(url)
    },
  })
  assert.deepEqual(urls, ['https://job.proginn.com/', 'https://job.proginn.com/?page=2'])
  assert.deepEqual(rows.map((row) => row.upstreamId), ['a', 'b'])
  assert.equal(rows[1].credit, 'https://job.proginn.com/?page=2')
})
