// @ts-nocheck
import { decode } from './text.ts'

function tag(block, name) {
  const found = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, 'i').exec(block)
  if (!found) return ''
  let value = found[1].trim()
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(value)
  if (cdata) value = cdata[1]
  return decode(value).trim()
}

export function rssItems(xml) {
  const items = []
  const re = /<item\b[^>]*>([\s\S]*?)<\/item>/gi
  let found
  while ((found = re.exec(xml))) {
    const block = found[1]
    const link = tag(block, 'link') || tag(block, 'guid')
    items.push({
      title: tag(block, 'title'),
      link,
      region: tag(block, 'region'),
      country: tag(block, 'country'),
      category: tag(block, 'category'),
      type: tag(block, 'type'),
      pubDate: tag(block, 'pubDate'),
      description: tag(block, 'description'),
    })
  }
  return items
}
