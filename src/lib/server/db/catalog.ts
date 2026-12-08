import { access } from 'node:fs/promises'
import type Database from 'better-sqlite3'
import { CATALOG_PATH, loadCatalog } from '../../crawl/catalog.ts'
import { CATEGORY_SLUGS } from '../../crawl/taxonomy.ts'

const COLUMNS = [
  'id',
  'id_scheme',
  'source',
  'catalog',
  'board',
  'title',
  'company',
  'url',
  'location',
  'eligibility',
  'reason',
  'remote_basis',
  'employment',
  'pay',
  'category',
  'published_at',
  'credit',
  'heat',
  'last_seen',
]

type CatalogRecord = {
  id: string
  idScheme: string | null
  source: string
  catalog: string
  board: string | null
  title: string
  company: string | null
  url: string
  location: string
  eligibility: unknown
  reason: string | null
  remoteBasis: string | null
  employment: string | null
  pay: unknown
  category: string | null
  publishedAt: string | null
  credit: string | null
  heat: unknown
  lastSeen: string | null
}

type Catalog = {
  updatedAt: string | null
  records: Record<string, CatalogRecord>
}

type CatalogWriteRecord = {
  id?: string
  idScheme?: string | null
  source?: string | null
  catalog?: string | null
  board?: string | null
  title?: string | null
  company?: string | null
  url?: string | null
  location?: string | null
  eligibility?: unknown
  reason?: string | null
  remoteBasis?: string | null
  employment?: string | null
  pay?: unknown
  category?: string | null
  publishedAt?: string | null
  credit?: string | null
  heat?: unknown
  lastSeen?: string | null
}

type CatalogWrite = {
  updatedAt?: string | null
  records?: Record<string, CatalogWriteRecord>
}

type RecordRow = {
  id: string
  id_scheme: string | null
  source: string
  catalog: string
  board: string | null
  title: string
  company: string | null
  url: string
  location: string
  eligibility: string | null
  reason: string | null
  remote_basis: string | null
  employment: string | null
  pay: string | null
  category: string | null
  published_at: string | null
  credit: string | null
  heat: string | null
  last_seen: string | null
}

export type ListedRecord = {
  id: string
  title: string
  company: string | null
  source: string
  catalog: string
  location: string
  publishedAt: string | null
  url: string
}

function jsonText(value: unknown) {
  if (value == null) return null
  return JSON.stringify(value)
}

function jsonValue(text: string | null): unknown {
  if (text == null) return null
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed
  } catch {
    return null
  }
}

function rowToRecord(row: RecordRow): CatalogRecord {
  return {
    id: row.id,
    idScheme: row.id_scheme,
    source: row.source,
    catalog: row.catalog,
    board: row.board,
    title: row.title,
    company: row.company,
    url: row.url,
    location: row.location,
    eligibility: jsonValue(row.eligibility),
    reason: row.reason,
    remoteBasis: row.remote_basis,
    employment: row.employment,
    pay: jsonValue(row.pay),
    category: row.category,
    publishedAt: row.published_at,
    credit: row.credit,
    heat: jsonValue(row.heat),
    lastSeen: row.last_seen,
  }
}

export function writeCatalog(db: Database.Database, catalog: CatalogWrite) {
  const assignments = COLUMNS.filter((column) => column !== 'id').map((column) => `${column} = excluded.${column}`)
  const upsert = db.prepare(`
    INSERT INTO records (${COLUMNS.join(', ')})
    VALUES (${COLUMNS.map(() => '?').join(', ')})
    ON CONFLICT(id) DO UPDATE SET
      ${assignments.join(', ')}
  `)
  const setUpdated = db.prepare(`
    INSERT INTO meta (key, value) VALUES ('updated_at', ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `)
  const tx = db.transaction((records: Record<string, CatalogWriteRecord>) => {
    for (const row of Object.values(records)) {
      if (!row?.id || !row.source || !row.catalog || !row.url) continue
      upsert.run(
        row.id,
        row.idScheme ?? null,
        row.source ?? null,
        row.catalog ?? null,
        row.board ?? null,
        row.title ?? '',
        row.company ?? null,
        row.url ?? null,
        row.location ?? '',
        jsonText(row.eligibility),
        row.reason ?? null,
        row.remoteBasis ?? null,
        row.employment ?? null,
        jsonText(row.pay),
        row.category ?? null,
        row.publishedAt ?? null,
        row.credit ?? null,
        jsonText(row.heat),
        row.lastSeen ?? null,
      )
    }
    setUpdated.run(catalog.updatedAt ?? null)
  })
  tx(catalog.records ?? {})
}

function readRows(db: Database.Database): Catalog {
  const meta = db.prepare<[], { value: string | null }>(`SELECT value FROM meta WHERE key = 'updated_at'`).get()
  const rows = db.prepare<[], RecordRow>(`SELECT * FROM records`).all()
  const records: Record<string, CatalogRecord> = {}
  for (const row of rows) {
    const record = rowToRecord(row)
    records[record.id] = record
  }
  return { updatedAt: meta?.value ?? null, records }
}

export async function readCatalog(db: Database.Database): Promise<Catalog> {
  const count = db.prepare<[], { c: number }>(`SELECT COUNT(*) AS c FROM records`).get()
  if ((count?.c ?? 0) === 0) {
    try {
      await access(CATALOG_PATH)
      writeCatalog(db, await loadCatalog(CATALOG_PATH))
    } catch (error: unknown) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error
    }
  }
  return readRows(db)
}

const CATEGORY_SLUG_SET = new Set<string>(CATEGORY_SLUGS.filter((slug): slug is string => typeof slug === 'string'))

function validCategorySlugs(values: string[]): string[] {
  const seen = new Set<string>()
  const slugs: string[] = []
  for (const value of values) {
    const slug = value.trim()
    if (!CATEGORY_SLUG_SET.has(slug) || seen.has(slug)) continue
    seen.add(slug)
    slugs.push(slug)
  }
  return slugs
}

function listedFrom(row: RecordRow): ListedRecord {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    source: row.source,
    catalog: row.catalog,
    location: row.location,
    publishedAt: row.published_at,
    url: row.url,
  }
}

const LIST_ORDER = 'ORDER BY published_at IS NULL, published_at DESC, id ASC'

export function queryRecords(db: Database.Database, input: { q: string, catalog: string, category?: string }): ListedRecord[] {
  const where: string[] = []
  const params: string[] = []
  if (input.catalog === 'jobs' || input.catalog === 'domestic') {
    where.push('catalog = ?')
    params.push(input.catalog)
  }
  if (input.category) {
    const slugs = validCategorySlugs(input.category.split(','))
    if (slugs.length === 0) where.push('1 = 0')
    else {
      where.push(`category IN (${slugs.map(() => '?').join(', ')})`)
      params.push(...slugs)
    }
  }
  if (input.q) {
    where.push("(lower(title) LIKE '%' || lower(?) || '%' ESCAPE '\\' OR lower(coalesce(company,'')) LIKE '%' || lower(?) || '%' ESCAPE '\\')")
    const escaped = input.q.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_')
    params.push(escaped, escaped)
  }
  const sql = `
    SELECT id, title, company, source, catalog, location, published_at, url
    FROM records
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ${LIST_ORDER}
    LIMIT 200
  `
  return db.prepare<string[], RecordRow>(sql).all(...params).map(listedFrom)
}

export function listGuideJobs(
  db: Database.Database,
  input: { categories: string[], catalog: string, limit: number },
): { rows: ListedRecord[], total: number } {
  if (input.catalog !== 'jobs' && input.catalog !== 'domestic') return { rows: [], total: 0 }
  const slugs = validCategorySlugs(input.categories ?? [])
  if (slugs.length === 0) return { rows: [], total: 0 }
  const where = `catalog = ? AND category IN (${slugs.map(() => '?').join(', ')})`
  const params = [input.catalog, ...slugs]
  const counted = db.prepare<string[], { c: number }>(`SELECT COUNT(*) AS c FROM records WHERE ${where}`).get(...params)
  const total = counted?.c ?? 0
  const limit = Number.isFinite(input.limit) && input.limit > 0 ? Math.min(50, Math.floor(input.limit)) : 0
  if (limit <= 0) return { rows: [], total }
  const found = db.prepare<Array<string | number>, RecordRow>(`
    SELECT id, title, company, source, catalog, location, published_at, url
    FROM records
    WHERE ${where}
    ${LIST_ORDER}
    LIMIT ?
  `).all(...params, limit)
  return { rows: found.map(listedFrom), total }
}

export function catalogUpdatedAt(db: Database.Database): string | null {
  const meta = db.prepare<[], { value: string | null }>(`SELECT value FROM meta WHERE key = 'updated_at'`).get()
  return meta?.value ?? null
}
