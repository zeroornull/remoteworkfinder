export type InlinePart =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'link'; href: string; label: string }

const TOKEN = /(\*\*[^*]+\*\*|\[\[[^\]]+\]\])/g

function allowedHref(href: string): boolean {
  if (href.startsWith('/') && !href.startsWith('//')) return true
  return href.startsWith('https://')
}

export function inlineParts(text: string): InlinePart[] {
  const parts: InlinePart[] = []
  let last = 0
  for (const match of text.matchAll(TOKEN)) {
    const index = match.index ?? 0
    if (index > last) parts.push({ kind: 'text', text: text.slice(last, index) })
    const token = match[0]
    if (token.startsWith('**')) {
      parts.push({ kind: 'bold', text: token.slice(2, -2) })
    } else {
      const inner = token.slice(2, -2)
      const bar = inner.indexOf('|')
      const href = (bar === -1 ? '' : inner.slice(0, bar)).trim()
      const label = bar === -1 ? inner : inner.slice(bar + 1)
      if (allowedHref(href)) parts.push({ kind: 'link', href, label })
      else parts.push({ kind: 'text', text: label })
    }
    last = index + token.length
  }
  if (last < text.length) parts.push({ kind: 'text', text: text.slice(last) })
  if (parts.length === 0 && text.length === 0) parts.push({ kind: 'text', text: '' })
  return parts
}
