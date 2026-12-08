// @ts-nocheck
const NAMED = { amp: '&', lt: '<', gt: '>', nbsp: ' ', quot: '"', apos: "'" }

export function decode(value) {
  return String(value).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (all, ent) => {
    if (ent[0] === '#') {
      const hex = ent[1] === 'x' || ent[1] === 'X'
      const n = parseInt(ent.slice(hex ? 2 : 1), hex ? 16 : 10)
      if (!Number.isFinite(n) || n < 0 || n > 0x10FFFF) return all
      return String.fromCodePoint(n)
    }
    const key = ent.toLowerCase()
    return Object.prototype.hasOwnProperty.call(NAMED, key) ? NAMED[key] : all
  })
}

export function plain(html) {
  return decode(String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim())
}

export function dateOnly(value) {
  if (value == null || value === '') return null
  if (typeof value === 'number') {
    const ms = value < 1e12 ? value * 1000 : value
    const date = new Date(ms)
    return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10)
  }
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  const parsed = Date.parse(text)
  if (!Number.isFinite(parsed)) return null
  return new Date(parsed).toISOString().slice(0, 10)
}

export function shanghaiDate(now = new Date()) {
  return new Date(now.getTime() + 8 * 3600000).toISOString().slice(0, 10)
}

export function daysBetween(earlier, later) {
  return (Date.parse(later) - Date.parse(earlier)) / 86400000
}

export function employment(value) {
  const text = String(value || '').toLowerCase()
  if (!text) return null
  if (text.includes('intern')) return 'internship'
  if (text.includes('part')) return 'part-time'
  if (text.includes('contract') || text.includes('freelance') || text.includes('temporary')) return 'contract'
  return text.includes('full') ? 'full-time' : null
}

export function workplaceOf(value, isRemote) {
  if (isRemote === true) return 'remote'
  const text = String(value || '').toLowerCase().replace(/_/g, '-')
  if (text.includes('hybrid')) return 'hybrid'
  const negatedRemote = /not remote|no remote|非远程/.test(text)
  if ((/\bremote\b/.test(text) || text.includes('远程')) && !negatedRemote) return 'remote'
  if (text.includes('on-site') || text.includes('onsite') || text.includes('on site')) return 'onsite'
  return 'unknown'
}
