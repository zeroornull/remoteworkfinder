import type Database from 'better-sqlite3'
import { sources } from '../crawl/crawl.ts'
import { shanghaiStamp } from '../crawl/text.ts'
import { runAll } from '../crawl/run.ts'

const FRESH_MS = 3 * 60 * 60 * 1000

type RunRow = {
  id: number
  started_at: string
  finished_at: string | null
  ok: number
  detail: string | null
}

type Failure = { name?: string }
type Step = { name?: string, ok?: boolean | number, message?: string }

export type RunDetail = {
  total: number
  current: string | null
  steps: Step[]
  failures: Failure[]
  note?: string
}

type RunAll = () => Promise<unknown>

function isFresh(startedAt: string, now: number) {
  const parsed = Date.parse(startedAt)
  if (!Number.isFinite(parsed)) return false
  return now - parsed < FRESH_MS
}

function parseDetail(text: string | null): RunDetail | null {
  if (text == null || text === '') return null
  try {
    const value: unknown = JSON.parse(text)
    if (Array.isArray(value)) {
      return { total: 0, current: null, steps: [], failures: value as Failure[] }
    }
    if (!value || typeof value !== 'object') return null
    const record = value as Partial<RunDetail>
    return {
      total: Number(record.total) || 0,
      current: typeof record.current === 'string' ? record.current : null,
      steps: Array.isArray(record.steps) ? record.steps : [],
      failures: Array.isArray(record.failures) ? record.failures : [],
      note: typeof record.note === 'string' ? record.note : undefined,
    }
  } catch {
    return null
  }
}

export function failedSourceNames(detail: RunDetail | null) {
  const names: string[] = []
  const push = (name: unknown) => {
    if (typeof name !== 'string' || name === '' || names.includes(name)) return
    names.push(name)
  }
  if (!detail) return names
  for (const step of detail.steps) {
    if (step.ok === false || step.ok === 0) push(step.name)
  }
  for (const failure of detail.failures) push(failure.name)
  return names
}

function present(row: RunRow) {
  const detail = parseDetail(row.detail)
  return {
    id: row.id,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    ok: row.ok === 1,
    failedSources: failedSourceNames(detail),
    detail,
  }
}

function markStale(db: Database.Database, row: RunRow, finishedAt: string) {
  let detail: Record<string, unknown> = {}
  if (row.detail) {
    try {
      const parsed: unknown = JSON.parse(row.detail)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) detail = parsed as Record<string, unknown>
      else detail = { failures: parsed ?? [] }
    } catch {
      detail = {}
    }
  }
  detail.current = null
  detail.note = 'went stale'
  db.prepare(`UPDATE crawl_runs SET finished_at = ?, ok = 0, detail = ? WHERE id = ?`).run(finishedAt, JSON.stringify(detail), row.id)
}

export function requestManualCrawl(db: Database.Database, run: RunAll = runAll, now = Date.now()) {
  const open = db.prepare(`SELECT id, started_at, finished_at, ok, detail FROM crawl_runs WHERE finished_at IS NULL`).all() as RunRow[]
  if (open.some((row) => isFresh(row.started_at, now))) return { status: 409 as const }
  const finishedAt = shanghaiStamp(new Date(now))
  for (const row of open) markStale(db, row, finishedAt)
  void Promise.resolve()
    .then(() => run())
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error)
      process.stderr.write(`manual crawl failed=${message}\n`)
    })
  return { status: 202 as const }
}

export function adminSnapshot(db: Database.Database, now = Date.now()) {
  const rows = db.prepare(`
    SELECT id, started_at, finished_at, ok, detail
    FROM crawl_runs
    ORDER BY id DESC
    LIMIT 30
  `).all() as RunRow[]
  const unfinished = db.prepare(`
    SELECT id, started_at, finished_at, ok, detail
    FROM crawl_runs
    WHERE finished_at IS NULL
    ORDER BY id DESC
  `).all() as RunRow[]
  const openRow = unfinished[0]
  return {
    runs: rows.map(present),
    open: openRow ? present(openRow) : null,
    blocked: unfinished.some((row) => isFresh(row.started_at, now)),
    sourceCount: Object.keys(sources).length,
  }
}
