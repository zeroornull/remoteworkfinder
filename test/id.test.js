import { test } from 'node:test'
import assert from 'node:assert/strict'
import { atsId, jobicyId, oneformaId, wwrId } from '../src/lib/crawl/id.ts'

test('jobicy and wwr ids match saved pages', () => {
  assert.equal(jobicyId('https://jobicy.com/jobs/152991-business-development-manager-junior-to-mid-level-hong-kong'), 'jobicy-ecce198a745883a8079e')
  assert.equal(jobicyId('https://jobicy.com/jobs/157947-ai-trainers-network-cantonese?ref=feed'), 'jobicy-9562e74c097c905a6bee')
  assert.equal(wwrId('https://weworkremotely.com/remote-jobs/everpure-account-executive-china?utm_source=rss&utm_medium=feed&utm_campaign=remote-sales-and-marketing-jobs'), 'wwr-c8f8cbeb0f998f96995f')
  assert.equal(wwrId('https://weworkremotely.com/remote-jobs/coinstats-social-media-manager-for-x?utm_source=rss&utm_medium=feed&utm_campaign=remote-sales-and-marketing-jobs'), 'wwr-bc88fdef25b875ac19ac')
  assert.notEqual(wwrId('https://weworkremotely.com/remote-jobs/everpure-account-executive-china'), 'wwr-c8f8cbeb0f998f96995f')
})

test('ats ids match saved lever, ashby, and greenhouse jobs', () => {
  assert.equal(atsId('lever', 'animocabrands', 'aa8de320-7602-4b1d-8dcf-ed982ef8a225'), '2d22b1e588385c8e412d298a')
  assert.equal(atsId('lever', 'animocabrands', '285292d5-c197-4e01-b291-a2d66affe5d3'), 'ef6176d287b39451b21f9eb5')
  assert.equal(atsId('lever', 'weloglobal', 'bc2206db-7a4a-44bd-9708-15f61bf413f0'), 'b1f42d1b2ebfa7be3dca1e6e')
  assert.equal(atsId('ashby', 'lilt-production', 'bf512e0a-e388-45ce-b7db-c1c07978e3e9'), 'a1558893a09e9ec0c11a0720')
  assert.equal(atsId('ashby', 'supabase', '9a48e441-16c8-488d-a056-0e132f09d65d'), '70f7887f1b62597a5e278baf')
  assert.equal(atsId('ashby', 'supabase', '3b5d54ca-741b-45ac-bd3f-31605a0d3541'), 'd638e25efe285e2c6ee6b221')
  assert.equal(atsId('greenhouse', 'agency', '4857878101'), '8c27c6dda292c0af33ed4f0d')
  assert.equal(atsId('greenhouse', 'agency', '4678403101'), 'bd861901a402a22a97564130')
  assert.notEqual(atsId('greenhouse', 'agency', '4464331101'), '8c27c6dda292c0af33ed4f0d')
})

test('oneforma id is the wp_job_id', () => {
  assert.equal(oneformaId('826'), 'oneforma-826')
  assert.equal(oneformaId(828), 'oneforma-828')
})
