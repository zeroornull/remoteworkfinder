import { test } from 'node:test'
import assert from 'node:assert/strict'
import { decide } from '../src/lib/crawl/eligibility.ts'

function job(over) {
  return { source: 'lever', workplace: 'remote', location: '', description: '', title: '', ...over }
}

test('china, hong kong, and worldwide remote are kept; a regionless remote job is not', () => {
  assert.equal(decide(job({ location: 'China' })).eligibility, 'china')
  assert.equal(decide(job({ location: 'Hong Kong', source: 'jobicy' })).eligibility, 'china')
  assert.equal(decide(job({ location: 'World Wide - Remote', workplace: 'remote' })).eligibility, 'worldwide')
  assert.equal(decide(job({ location: 'Anywhere in the World' })).eligibility, 'worldwide')
  assert.equal(decide(job({ location: 'Remote' })).reason, 'no-region')
  assert.equal(decide(job({ location: 'Anywhere in the US' })).reason, 'no-region')
  assert.equal(decide(job({ location: 'Belgium', source: 'jobicy' })).reason, 'no-region')
  const worldwideRemote = decide(job({ location: 'Worldwide REMOTE', workplace: undefined, title: 'Engineer', description: 'Build software.' }))
  assert.deepEqual(worldwideRemote, { keep: true, reason: null, eligibility: 'worldwide', remoteBasis: 'location' })
})

test('visa, residency, onsite, and negated relocation follow the stated rule', () => {
  assert.equal(decide(job({ location: 'World Wide - Remote', description: 'No visa sponsorship' })).reason, 'visa-or-relocation')
  assert.equal(decide(job({ location: 'China', description: 'must be based in the United States' })).reason, 'residency')
  assert.equal(decide(job({ location: 'China', description: 'This role does not include relocation required for candidates.' })).eligibility, 'china')
  assert.equal(decide(job({ location: 'United States', workplace: 'onsite' })).reason, 'onsite-outside-china')
  assert.equal(decide(job({ location: 'China', workplace: 'onsite' })).eligibility, 'china')
  assert.equal(decide(job({
    location: 'Brazil · China',
    description: 'You have been living in one of the available locations for at least 5 years. You are based in one of the locations where the project is available.',
  })).reason, 'residency')
})

test('domestic posts expire after 90 days and drop account trading', () => {
  const kept = decide({ catalog: 'domestic', title: '远程前端', publishedAt: '2026-12-01', today: '2026-12-07', description: '' })
  assert.equal(kept.keep, true)
  assert.equal(kept.remoteBasis, 'text')
  assert.equal(decide({ catalog: 'domestic', title: '前端招聘', publishedAt: '2026-12-01', today: '2026-12-07', description: '远程办公' }).keep, true)
  assert.equal(decide({ catalog: 'domestic', title: '渣打银行 广州 天津', publishedAt: '2026-12-01', today: '2026-12-07', description: '到岗办公' }).reason, 'not-remote')
  assert.equal(decide({ catalog: 'domestic', title: '远程前端', publishedAt: '2026-09-07', today: '2026-12-07' }).reason, 'older-than-90-days')
  assert.equal(decide({ catalog: 'domestic', title: '远程 租号', publishedAt: '2026-12-01', today: '2026-12-07' }).reason, 'scam-account')
  assert.equal(decide({ catalog: 'domestic', title: '远程前端', publishedAt: null, today: '2026-12-07' }).reason, 'undated')
})

test('a negation in an earlier sentence does not cancel residency, and the title is scanned', () => {
  const residency = decide({
    catalog: 'jobs',
    location: 'United States',
    title: 'Engineer',
    description: 'No experience required. You must be based in the United States.',
  })
  assert.equal(residency.keep, false)
  assert.equal(residency.reason, 'residency')
  const citizens = decide({
    catalog: 'jobs',
    title: 'US citizens only',
    description: '',
    location: 'Worldwide',
    workplace: 'remote',
  })
  assert.equal(citizens.keep, false)
  assert.equal(citizens.reason, 'citizens-only')
})
