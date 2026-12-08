import { httpUrl } from '#lib/safe-url.ts'
import { openDb } from '#lib/server/db/client.ts'
import { queryRecords } from '#lib/server/db/catalog.ts'

export function load({ url }: { url: URL }) {
  const q = url.searchParams.get('q')?.trim() ?? ''
  const requested = url.searchParams.get('catalog')
  const catalog = requested === 'jobs' || requested === 'domestic' ? requested : ''
  const rows = queryRecords(openDb(), { q, catalog }).map((row) => ({
    ...row,
    url: httpUrl(row.url),
  }))
  return { q, catalog, rows }
}
