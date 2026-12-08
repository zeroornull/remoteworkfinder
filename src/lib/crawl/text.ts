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

const SHANGHAI = {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
}

function shanghaiParts(now) {
  const parts = new Intl.DateTimeFormat('en-US', SHANGHAI).formatToParts(now)
  const pick = (type) => parts.find((part) => part.type === type).value
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: pick('hour'),
    minute: pick('minute'),
    second: pick('second'),
  }
}

export function shanghaiStamp(now = new Date()) {
  const part = shanghaiParts(now)
  return `${part.year}-${part.month}-${part.day}T${part.hour}:${part.minute}:${part.second}+08:00`
}

export function shanghaiDate(now = new Date()) {
  return shanghaiStamp(now).slice(0, 10)
}

export function shanghaiClock(value) {
  if (value == null || String(value).trim() === '') return ''
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) return ''
  const part = shanghaiParts(new Date(parsed))
  return `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute}:${part.second}`
}

export function dateOnly(value) {
  if (value == null || value === '') return null
  if (typeof value === 'number') {
    const ms = value < 1e12 ? value * 1000 : value
    const date = new Date(ms)
    return Number.isNaN(date.getTime()) ? null : shanghaiDate(date)
  }
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text
  const parsed = Date.parse(text)
  if (!Number.isFinite(parsed)) return null
  return shanghaiDate(new Date(parsed))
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
