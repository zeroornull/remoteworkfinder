import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guides, payments, guideBySlug, paymentBySlug } from '../src/lib/guides/content.ts'
import { inlineParts } from '../src/lib/guides/inline.ts'
import { CATEGORY_SLUGS } from '../src/lib/crawl/taxonomy.ts'

function strings(value, out = []) {
  if (typeof value === 'string') out.push(value)
  else if (Array.isArray(value)) for (const item of value) strings(item, out)
  else if (value && typeof value === 'object') for (const item of Object.values(value)) strings(item, out)
  return out
}

test('guide and payment slugs are unique and resolvable', () => {
  assert.equal(guides.length, 18)
  assert.equal(payments.length, 4)
  assert.equal(new Set(guides.map((guide) => guide.slug)).size, 18)
  assert.equal(new Set(payments.map((payment) => payment.slug)).size, 4)
  for (const guide of guides) {
    assert.equal(guideBySlug(guide.slug)?.slug, guide.slug)
    assert.equal(guide.minutes > 0, true)
  }
  for (const payment of payments) assert.equal(paymentBySlug(payment.slug)?.slug, payment.slug)
  assert.equal(guideBySlug('missing'), null)
  assert.equal(paymentBySlug('missing'), null)
})

test('internal guide and payment links resolve', () => {
  const markup = [...strings(guides), ...strings(payments)].join('\n')
  const hrefs = [...markup.matchAll(/\[\[([^\]|]+)\|([^\]]+)\]\]/g)].map((match) => match[1])
  assert.equal(hrefs.length > 0, true)
  for (const href of hrefs) {
    const guide = href.match(/^\/guides\/([a-z0-9-]+)\/?$/)
    const payment = href.match(/^\/payments\/([a-z0-9-]+)\/?$/)
    if (guide) assert.ok(guideBySlug(guide[1]), href)
    else if (payment) assert.ok(paymentBySlug(payment[1]), href)
    else if (href === '/payments/' || href === '/payments') assert.ok(true)
    else assert.fail(href)
  }
})

test('job blocks only use known categories', () => {
  for (const guide of guides) {
    for (const block of guide.blocks) {
      if (block.kind !== 'jobs') continue
      for (const category of block.categories) assert.ok(CATEGORY_SLUGS.includes(category), category)
      for (const catalog of block.catalogs) assert.ok(catalog === 'jobs' || catalog === 'domestic')
    }
  }
})

test('inlineParts keeps bold and https links, drops other schemes', () => {
  assert.deepEqual(inlineParts('见 **原文**'), [
    { kind: 'text', text: '见 ' },
    { kind: 'bold', text: '原文' },
  ])
  assert.deepEqual(inlineParts('看 [[https://example.com/a|官网]]'), [
    { kind: 'text', text: '看 ' },
    { kind: 'link', href: 'https://example.com/a', label: '官网' },
  ])
  assert.deepEqual(inlineParts('[[javascript:alert(1)|点]] 和 [[http://example.com/a|旧]]'), [
    { kind: 'text', text: '点' },
    { kind: 'text', text: ' 和 ' },
    { kind: 'text', text: '旧' },
  ])
})
