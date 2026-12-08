// @ts-nocheck
import { normalize } from './normalize.ts'
import { shanghaiDate } from './text.ts'
import { pull as pullAshby } from './sources/ashby.ts'
import { pull as pullGreenhouse } from './sources/greenhouse.ts'
import { pull as pullJobicy } from './sources/jobicy.ts'
import { pull as pullEleduck } from './sources/eleduck.ts'
import { pull as pullLever } from './sources/lever.ts'
import { pull as pullOneforma } from './sources/oneforma.ts'
import { pull as pullProginn } from './sources/proginn.ts'
import { pull as pullRebase } from './sources/rebase.ts'
import { pull as pullRecruitee } from './sources/recruitee.ts'
import { pull as pullV2ex } from './sources/v2ex.ts'
import { pull as pullWwr } from './sources/wwr.ts'

export const sources = {
  jobicy: pullJobicy,
  wwr: pullWwr,
  lever: pullLever,
  ashby: pullAshby,
  greenhouse: pullGreenhouse,
  recruitee: pullRecruitee,
  rebase: pullRebase,
  v2ex: pullV2ex,
  eleduck: pullEleduck,
  oneforma: pullOneforma,
  proginn: pullProginn,
}
export function select(results, { limit = Infinity, rejected = false } = {}) {
  const kept = []
  const dropped = []
  for (const row of results) (row.keep ? kept : dropped).push(row.record)
  return {
    kept: kept.slice(0, limit),
    rejected: rejected ? dropped : [],
    counts: { scanned: results.length, kept: kept.length, rejected: dropped.length },
  }
}

export async function crawl(name, opts = {}) {
  const pull = sources[name]
  if (!pull) throw new Error(`unknown source ${name}`)
  const today = opts.today || shanghaiDate()
  const raws = await pull(opts)
  return select(raws.map((raw) => normalize(raw, { rates: opts.rates || null, today })), opts)
}
