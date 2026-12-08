import { CATEGORY_SLUGS } from '#lib/crawl/taxonomy.ts'
import { httpUrl } from '#lib/safe-url.ts'
import { openDb } from '#lib/server/db/client.ts'
import { queryRecords } from '#lib/server/db/catalog.ts'

export function load({ url }: { url: URL }) {
  const q = url.searchParams.get('q')?.trim() ?? ''
  const requested = url.searchParams.get('catalog')
  const catalog = requested === 'jobs' || requested === 'domestic' ? requested : ''
  const requestedCategory = url.searchParams.get('category')?.trim() ?? ''
  const category = requestedCategory
    .split(',')
    .map((slug) => slug.trim())
    .filter((slug) => CATEGORY_SLUGS.includes(slug))
    .join(',')
  const rows = queryRecords(openDb(), { q, catalog, category }).map((row) => ({
    ...row,
    url: httpUrl(row.url),
  }))
  return { q, catalog, category, rows }
}
