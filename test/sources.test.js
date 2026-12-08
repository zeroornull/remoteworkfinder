import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crawl } from '../src/lib/crawl/crawl.ts'
import { parseOneforma } from '../src/lib/crawl/sources/oneforma.ts'
import { normalize } from '../src/lib/crawl/normalize.ts'

const usd = { USD: { rate: 6.66266906522753, date: '2026-12-07' } }

test('jobicy adapter hashes the clean URL, converts pay, and drops the description', async () => {
  const result = await crawl('jobicy', {
    today: '2026-12-07',
    limit: 10,
    rates: usd,
    fetchText: async () => JSON.stringify({
      jobs: [
        {
          id: 152991,
          url: 'https://jobicy.com/jobs/152991-business-development-manager-junior-to-mid-level-hong-kong?ref=1',
          jobTitle: 'Business Development Manager',
          companyName: 'Everpure',
          jobGeo: 'Hong Kong',
          jobType: ['Full-Time'],
          jobDescription: '<p>secret body should not be stored</p>',
          pubDate: '2026-11-13T00:00:00Z',
          salaryMin: '27.6',
          salaryMax: '27.6',
          salaryCurrency: 'USD',
          salaryPeriod: 'hourly',
        },
        {
          id: 1,
          url: 'https://jobicy.com/jobs/1-belgium',
          jobTitle: 'Solutions Architect',
          companyName: 'SolarWinds',
          jobGeo: 'Belgium',
          jobType: ['Full-Time'],
          pubDate: '2026-12-06T00:00:00Z',
        },
      ],
    }),
  })
  assert.equal(result.counts.kept, 1)
  assert.equal(result.counts.rejected, 1)
  const row = result.kept[0]
  assert.equal(row.id, 'jobicy-ecce198a745883a8079e')
  assert.equal(row.eligibility, 'china')
  assert.equal(row.category, 'marketing')
  assert.equal(row.pay.min, 183.89)
  assert.equal(row.pay.currency, 'CNY')
  assert.equal(row.credit, 'https://jobicy.com/')
  assert.equal(JSON.stringify(row).includes('secret body'), false)
  assert.equal('description' in row, false)
})

test('wwr adapter decodes the feed URL before hashing', async () => {
  const xml = `<?xml version="1.0"?><rss><channel><item>
    <title>Everpure: Account Executive</title>
    <link>https://weworkremotely.com/remote-jobs/everpure-account-executive-china?utm_source=rss&amp;utm_medium=feed&amp;utm_campaign=remote-sales-and-marketing-jobs</link>
    <region>China</region>
    <category>Sales</category>
    <type>Full-Time</type>
    <pubDate>Fri, 13 Nov 2026 00:00:00 +0000</pubDate>
    <description>&lt;p&gt;secret rss body&lt;/p&gt;</description>
  </item></channel></rss>`
  const result = await crawl('wwr', {
    today: '2026-12-07',
    feeds: ['https://example.test/feed.rss'],
    pauseMs: 0,
    fetchText: async () => xml,
  })
  assert.equal(result.kept[0].id, 'wwr-c8f8cbeb0f998f96995f')
  assert.equal(result.kept[0].company, 'Everpure')
  assert.equal(result.kept[0].category, 'marketing')
  assert.equal(JSON.stringify(result.kept[0]).includes('secret rss'), false)
})

test('lever and greenhouse adapters use the upstream ids that were saved', async () => {
  const lever = await crawl('lever', {
    today: '2026-12-07',
    list: ['animocabrands'],
    pauseMs: 0,
    fetchText: async () => JSON.stringify([{
      id: 'aa8de320-7602-4b1d-8dcf-ed982ef8a225',
      text: 'Lead Data Analyst',
      hostedUrl: 'https://jobs.lever.co/animocabrands/aa8de320-7602-4b1d-8dcf-ed982ef8a225',
      categories: { location: 'China', commitment: 'Contract' },
      workplaceType: 'remote',
      descriptionPlain: 'secret lever body',
      createdAt: 1791538504149,
    }]),
  })
  assert.equal(lever.kept[0].id, '2d22b1e588385c8e412d298a')
  assert.equal(lever.kept[0].company, 'Animoca Brands')
  assert.equal(lever.kept[0].employment, 'contract')
  assert.equal(JSON.stringify(lever.kept[0]).includes('secret lever'), false)

  const greenhouse = await crawl('greenhouse', {
    today: '2026-12-07',
    list: ['agency'],
    pauseMs: 0,
    fetchText: async () => JSON.stringify({
      jobs: [{
        id: 4857878101,
        internal_job_id: 4464331101,
        title: 'Project Manager',
        company_name: 'Meridial',
        absolute_url: 'https://job-boards.eu.greenhouse.io/agency/jobs/4857878101',
        location: { name: 'World Wide - Remote' },
        content: '<p>secret greenhouse body</p>',
        first_published: '2026-12-01T00:00:00Z',
      }],
    }),
  })
  assert.equal(greenhouse.kept[0].id, '8c27c6dda292c0af33ed4f0d')
  assert.equal(greenhouse.kept[0].eligibility, 'worldwide')
  assert.equal(JSON.stringify(greenhouse.kept[0]).includes('secret greenhouse'), false)
})

test('oneforma keeps a china location and drops a residency lock', () => {
  const open = parseOneforma(`<script>var context = {"wp_job_id":"828","marketing_title":"Search Evaluator","page_location":"https://www.oneforma.com/projects/x/"};</script><span class="job-location-preview">China</span>`, 'https://www.oneforma.com/projects/x/')
  const kept = normalize(open, { today: '2026-12-07' })
  assert.equal(kept.keep, true)
  assert.equal(kept.record.id, 'oneforma-828')
  assert.equal(kept.record.category, 'ai_data')

  const locked = parseOneforma(`<script>var context = {"wp_job_id":"826","marketing_title":"Local Maps Search Evaluator","page_location":"https://www.oneforma.com/projects/local-maps-search-evaluator/"};</script><span class="job-location-preview">Brazil · China</span><p>You have been living in one of the available locations for at least 5 years.</p>`, 'https://www.oneforma.com/projects/local-maps-search-evaluator/')
  const dropped = normalize(locked, { today: '2026-12-07' })
  assert.equal(dropped.keep, false)
  assert.equal(dropped.record.reason, 'residency')
  assert.equal(dropped.record.id, 'oneforma-826')
})

test('rebase keeps a priced issue inside 90 days and drops an old one', async () => {
  const result = await crawl('rebase', {
    today: '2026-12-07',
    rejected: true,
    fetchText: async () => JSON.stringify([
      {
        number: 1399,
        title: '[远程/香港] 薪水 5000-10000USD/月',
        html_url: 'https://github.com/rebase-network/who-is-hiring/issues/1399',
        user: { login: 'alice' },
        body: 'secret issue body',
        created_at: '2026-12-01T00:00:00Z',
        comments: 4,
      },
      {
        number: 1,
        title: '远程老帖',
        html_url: 'https://github.com/rebase-network/who-is-hiring/issues/1',
        user: { login: 'bob' },
        body: '',
        created_at: '2026-01-01T00:00:00Z',
        comments: 0,
      },
    ]),
  })
  assert.equal(result.counts.kept, 1)
  assert.equal(result.kept[0].id, 'rebase-1399')
  assert.equal(result.kept[0].pay.min, 5000)
  assert.equal(result.kept[0].pay.currency, 'USD')
  assert.equal(result.kept[0].heat.comments, 4)
  assert.equal(JSON.stringify(result.kept[0]).includes('secret issue'), false)
  assert.equal(result.rejected.length, 0)
})
