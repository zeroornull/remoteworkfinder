import { readFileSync } from 'node:fs'
import type Database from 'better-sqlite3'
import type Redis from 'ioredis'
import { mergeCatalog } from './catalog.ts'
import { crawl as defaultCrawl, sources as defaultSources } from './crawl.ts'
import { shanghaiDate } from './text.ts'
import { readCatalog, writeCatalog } from '../server/db/catalog.ts'
import { openDb } from '../server/db/client.ts'
import { createRedis, redisLock } from '../server/lock.ts'

type Failure = { name: string, message: string }

type Step = { name: string, ok: boolean, message: string }

type Progress = { total: number, current: string | null, steps: Step[] }

type CatalogShape = {
  updatedAt: string | null
  records: Record<string, { id?: string, lastSeen?: string | null } & Record<string, unknown>>
}

type CrawlFn = (
  name: string,
  opts: { today: string, rates: unknown, limit: number },
) => Promise<{
  kept: CatalogShape['records'][string][]
  counts: { scanned: number, kept: number, rejected: number }
}>

type Release = () => Promise<unknown> | unknown

type RunOptions = {
  today?: string
  rates?: unknown
  crawl?: CrawlFn
  sources?: Record<string, unknown>
  read?: () => Promise<CatalogShape> | CatalogShape
  write?: (catalog: CatalogShape) => Promise<unknown> | unknown
  lock?: { acquire: () => Promise<Release | null>, refresh?: () => Promise<boolean> }
  redis?: Redis
  log?: (message: string) => void
  db?: Database.Database
}

function ratesFromEnv() {
  const path = process.env.RATES_PATH
  if (!path) return null
  const data: unknown = JSON.parse(readFileSync(path, 'utf8'))
  if (data && typeof data === 'object' && 'rates' in data && data.rates) return data.rates
  return data
}

function finishRun(db: Database.Database | null, runId: number | null, ok: number, failures: Failure[], finishedAt: string, progress: Progress) {
  if (!db || runId == null) return
  progress.current = null
  db.prepare(`UPDATE crawl_runs SET finished_at = ?, ok = ?, detail = ? WHERE id = ?`)
    .run(finishedAt, ok, JSON.stringify({
      total: progress.total,
      current: null,
      steps: progress.steps,
      failures,
    }), runId)
}

export async function runAll(options: RunOptions = {}) {
  const today = options.today ?? shanghaiDate()
  const rates = Object.hasOwn(options, 'rates') ? options.rates : ratesFromEnv()
  const crawl: CrawlFn = options.crawl ?? defaultCrawl
  const sourceMap = options.sources ?? defaultSources
  const log = options.log ?? ((message: string) => {
    process.stderr.write(message)
  })
  let db: Database.Database | null = options.db ?? null
  if (db == null && options.write == null) db = openDb()
  const read = options.read ?? (async () => {
    if (db == null) throw new Error('missing db')
    return readCatalog(db)
  })
  const write = options.write ?? ((catalog: CatalogShape) => {
    if (db == null) throw new Error('missing db')
    writeCatalog(db, catalog)
  })
  let release: Release | null = null
  let redis: Redis | null = null
  let refreshTimer: NodeJS.Timeout | null = null
  let runId: number | null = null
  const failures: Failure[] = []
  let lockLost = false
  const ownsLock = options.lock == null
  const progress: Progress = { total: 0, current: null, steps: [] }
  try {
    let lock = options.lock
    if (lock == null) {
      redis = options.redis ?? createRedis({ retryStrategy: () => null })
      lock = redisLock(redis)
    }
    release = await lock.acquire()
    if (typeof release !== 'function') {
      log('skip lock held\n')
      return { skipped: true, failures }
    }
    if (db) {
      const info = db.prepare(`INSERT INTO crawl_runs (started_at, ok) VALUES (?, 0)`).run(new Date().toISOString())
      runId = Number(info.lastInsertRowid)
    }
    if (ownsLock && typeof lock.refresh === 'function') {
      const refresh = lock.refresh
      refreshTimer = setInterval(() => {
        void refresh().then(ok => {
          if (!ok) lockLost = true
        }).catch(() => {
          lockLost = true
        })
      }, 60_000)
      refreshTimer.unref()
    }
    const names = Object.keys(sourceMap)
    progress.total = names.length
    const saveProgress = () => {
      if (!db || runId == null) return
      db.prepare(`UPDATE crawl_runs SET detail = ? WHERE id = ?`).run(JSON.stringify({
        total: progress.total,
        current: progress.current,
        steps: progress.steps,
      }), runId)
    }
    let catalog = await read()
    for (const name of names) {
      if (lockLost) break
      progress.current = name
      saveProgress()
      try {
        const result = await crawl(name, { today, rates, limit: Infinity })
        catalog = mergeCatalog(catalog, result.kept, today)
        const counts = result.counts
        log(`${name} scanned=${counts.scanned} kept=${counts.kept} rejected=${counts.rejected}\n`)
        progress.steps.push({ name, ok: true, message: '' })
      } catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error)
        failures.push({ name, message })
        progress.steps.push({ name, ok: false, message })
        log(`${name} failed=${message}\n`)
      }
      saveProgress()
    }
    progress.current = null
    const finishedAt = new Date().toISOString()
    if (lockLost) {
      finishRun(db, runId, 0, failures, finishedAt, progress)
      log('skip lock lost\n')
      return { skipped: true, failures }
    }
    if (failures.length === names.length) {
      finishRun(db, runId, 0, failures, finishedAt, progress)
      return { skipped: false, failures }
    }
    await write(catalog)
    if (db) {
      db.prepare(`
        INSERT INTO meta (key, value) VALUES ('last_success_at', ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
      `).run(finishedAt)
    }
    finishRun(db, runId, 1, failures, finishedAt, progress)
    log(`catalog records=${Object.keys(catalog.records).length}\n`)
    return { skipped: false, failures }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error)
    finishRun(db, runId, 0, failures.concat([{ name: 'error', message }]), new Date().toISOString(), progress)
    throw error
  } finally {
    clearInterval(refreshTimer)
    try {
      if (typeof release === 'function') await release()
    } finally {
      if (options.redis == null) redis?.disconnect()
    }
  }
}
