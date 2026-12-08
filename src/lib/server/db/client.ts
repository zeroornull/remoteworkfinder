import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import Database from 'better-sqlite3'

const PATH = 'data/catalog.sqlite'

let db: Database.Database | null = null

export function ensureSchema(database: Database.Database) {
  database.pragma('journal_mode = WAL')
  database.exec(`
    CREATE TABLE IF NOT EXISTS records (
      id TEXT PRIMARY KEY,
      id_scheme TEXT,
      source TEXT NOT NULL,
      catalog TEXT NOT NULL,
      board TEXT,
      title TEXT NOT NULL,
      company TEXT,
      url TEXT NOT NULL,
      location TEXT NOT NULL DEFAULT '',
      eligibility TEXT,
      reason TEXT,
      remote_basis TEXT,
      employment TEXT,
      pay TEXT,
      category TEXT,
      published_at TEXT,
      credit TEXT,
      heat TEXT,
      last_seen TEXT
    );
    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE IF NOT EXISTS crawl_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      ok INTEGER NOT NULL DEFAULT 0,
      detail TEXT
    );
    CREATE INDEX IF NOT EXISTS records_published ON records(published_at);
  `)
}

export function openDb() {
  if (db) return db
  mkdirSync(dirname(PATH), { recursive: true })
  const opened = new Database(PATH)
  ensureSchema(opened)
  db = opened
  return db
}
