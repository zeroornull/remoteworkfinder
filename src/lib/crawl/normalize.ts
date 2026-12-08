// @ts-nocheck
import { decide } from './eligibility.ts'
import { atsId, jobicyId, oneformaId, wwrId } from './id.ts'
import { applyPay } from './pay.ts'
import { categorize } from './taxonomy.ts'

export function assignId(raw) {
  if (raw.source === 'jobicy') return { id: jobicyId(raw.url), idScheme: 'sha256-20' }
  if (raw.source === 'wwr') return { id: wwrId(raw.url), idScheme: 'sha256-20' }
  if (raw.source === 'lever' || raw.source === 'ashby' || raw.source === 'greenhouse') {
    return { id: atsId(raw.source, raw.board, raw.upstreamId), idScheme: 'sha256-24' }
  }
  if (raw.source === 'oneforma') return { id: oneformaId(raw.upstreamId), idScheme: 'upstream' }
  if (raw.source === 'recruitee') return { id: `recruitee-${raw.board}-${raw.upstreamId}`, idScheme: 'upstream' }
  if (raw.source === 'v2ex' || raw.source === 'rebase' || raw.source === 'eleduck' || raw.source === 'proginn') return { id: `${raw.source}-${raw.upstreamId}`, idScheme: 'upstream' }
  throw new Error(`unknown source ${raw.source}`)
}

/** Description is used for the keep/reject decision and is not copied onto the record. */
export function normalize(raw, { rates = null, today } = {}) {
  const decision = decide({ ...raw, today })
  const identity = assignId(raw)
  return {
    keep: decision.keep,
    record: {
      id: identity.id,
      idScheme: identity.idScheme,
      source: raw.source,
      catalog: raw.catalog === 'domestic' ? 'domestic' : 'jobs',
      board: raw.board || null,
      title: raw.title || '',
      company: raw.company || null,
      url: raw.url,
      location: raw.location || '',
      eligibility: decision.eligibility,
      reason: decision.reason,
      remoteBasis: decision.remoteBasis,
      employment: raw.employment || null,
      pay: applyPay(raw.pay, rates, today),
      category: categorize(raw.title, raw.sourceCategory),
      publishedAt: raw.publishedAt || null,
      credit: raw.credit || null,
      heat: raw.heat || null,
    },
  }
}
