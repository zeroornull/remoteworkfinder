// @ts-nocheck
const HARD = [
  { code: 'visa-or-relocation', re: /no visa sponsorship|unable to sponsor|cannot sponsor|not able to sponsor|do not sponsor|does not sponsor|will not sponsor|不提供签证|无法提供签证|不接受签证/i },
  { code: 'scam-account', re: /账号买卖|代买号|租号|卖号|收号/i },
]

const SOFT = [
  { code: 'visa-or-relocation', re: /visa sponsorship|work permit|relocation required|must relocate|需要签证|需要工作许可|必须搬迁|需要搬迁/i },
  { code: 'citizens-only', re: /citizens only|must be (?:an?\s+)?(?:[a-z.]+\s+)?citizen|仅限公民|必须是公民/i },
  { code: 'residency', re: /must be (?:based|located|residing|resident)|residents only|must reside|must live in|have been living in one of the available locations|based in one of the locations|居住地限制|仅限.{0,8}居住/i },
]

function negated(text, index) {
  const before = text.slice(Math.max(0, index - 48), index)
  const lower = before.toLowerCase()
  const re = /\b(?:no|not|without|don't|do not|does not)\b|不需要|无需|没有|并不/g
  let match
  while ((match = re.exec(lower))) {
    const between = before.slice(match.index + match[0].length)
    if (/[.!?。]/.test(between)) continue
    return true
  }
  return false
}

function matchRule(text, rules, honorNegation) {
  for (const rule of rules) {
    const re = new RegExp(rule.re.source, rule.re.flags.includes('g') ? rule.re.flags : `${rule.re.flags}g`)
    let found
    while ((found = re.exec(text))) {
      if (!honorNegation || !negated(text, found.index)) return rule.code
      if (found.index === re.lastIndex) re.lastIndex += 1
    }
  }
  return null
}

export function restriction(text) {
  const body = String(text || '')
  return matchRule(body, HARD, false) || matchRule(body, SOFT, true)
}

export function mentionsChina(location) {
  return /\bchina\b|中国大陆|中国|mainland china|\bhong kong\b|香港/i.test(location || '')
}

export function mentionsWorldwide(location) {
  const text = String(location || '').trim()
  if (/world\s*wide|\bworldwide\b|anywhere in the world|remote global/i.test(text)) return true
  return /^anywhere(?:\s*[-–—,:]\s*remote)?$/i.test(text)
}

export function remoteBasis(job) {
  if (job.workplace === 'remote') return 'workplace'
  if (job.source === 'jobicy' || job.source === 'wwr') return 'remote-feed'
  if (/\bremote\b|远程/i.test(job.location || '')) return 'location'
  return null
}

export function decide(job) {
  if (job.catalog === 'domestic') return decideDomestic(job)
  const location = job.location || ''
  const blocked = restriction(`${job.title || ''}\n${location}\n${job.description || ''}`)
  if (blocked) return { keep: false, reason: blocked, eligibility: null, remoteBasis: null }
  const china = mentionsChina(location)
  const worldwide = mentionsWorldwide(location)
  const remote = remoteBasis(job)
  const onsite = job.workplace === 'onsite' || job.workplace === 'hybrid'
  if (onsite && !china) return { keep: false, reason: 'onsite-outside-china', eligibility: null, remoteBasis: null }
  if (china) return { keep: true, reason: null, eligibility: 'china', remoteBasis: remote || (onsite ? 'onsite-china' : null) }
  if (worldwide && remote) return { keep: true, reason: null, eligibility: 'worldwide', remoteBasis: remote }
  if (worldwide) return { keep: false, reason: 'worldwide-not-remote', eligibility: null, remoteBasis: null }
  return { keep: false, reason: 'no-region', eligibility: null, remoteBasis: null }
}

function decideDomestic(job) {
  const blocked = restriction(`${job.title || ''}\n${job.description || ''}`)
  if (blocked) return { keep: false, reason: blocked, eligibility: null, remoteBasis: null }
  if (!job.publishedAt) return { keep: false, reason: 'undated', eligibility: null, remoteBasis: null }
  const age = (Date.parse(job.today) - Date.parse(job.publishedAt)) / 86400000
  if (!Number.isFinite(age) || age > 90) return { keep: false, reason: 'older-than-90-days', eligibility: null, remoteBasis: null }
  const blob = `${job.title || ''}\n${job.description || ''}`
  if (!/\bremote\b|远程|居家办公|\bwfh\b|work from home/i.test(blob)) {
    return { keep: false, reason: 'not-remote', eligibility: null, remoteBasis: null }
  }
  return { keep: true, reason: null, eligibility: null, remoteBasis: 'text' }
}
