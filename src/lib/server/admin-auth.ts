import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type Database from 'better-sqlite3'

const TOKEN_KEY = 'admin_token'
const HASH_KEY = 'admin_password_hash'
const WEEK = 7 * 24 * 60 * 60

type CookieWriter = {
  set: (name: string, value: string, options: {
    httpOnly: boolean
    sameSite: 'lax'
    path: string
    maxAge: number
    secure: boolean
  }) => void
}

type CookieDeleter = {
  delete: (name: string, options: { path: string }) => void
}

function envPassword() {
  const value = process.env.ADMIN_PASSWORD
  return typeof value === 'string' && value.length > 0 ? value : null
}

function storedHash(db: Database.Database) {
  const row = db.prepare(`SELECT value FROM meta WHERE key = ?`).get(HASH_KEY) as { value?: string | null } | undefined
  if (!row || typeof row.value !== 'string' || row.value.length === 0) return null
  return row.value
}

export function passwordConfigured(db: Database.Database) {
  if (envPassword()) return true
  return storedHash(db) != null
}


function verifyStored(submitted: string, stored: string) {
  const split = stored.indexOf(':')
  if (split <= 0) return false
  const salt = Buffer.from(stored.slice(0, split), 'hex')
  const expected = Buffer.from(stored.slice(split + 1), 'hex')
  if (salt.length !== 16 || expected.length === 0) return false
  const actual = scryptSync(submitted, salt, expected.length)
  if (actual.length !== expected.length) return false
  return timingSafeEqual(actual, expected)
}

export function saveAdminPassword(db: Database.Database, password: string) {
  if (envPassword() || storedHash(db)) return { ok: false as const, reason: 'configured' as const }
  if (password.length < 8) return { ok: false as const, reason: 'short' as const }
  const salt = randomBytes(16)
  const hash = scryptSync(password, salt, 32)
  const encoded = `${salt.toString('hex')}:${hash.toString('hex')}`
  const info = db.prepare(`
    INSERT INTO meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO NOTHING
  `).run(HASH_KEY, encoded)
  if (info.changes === 0) return { ok: false as const, reason: 'configured' as const }
  return { ok: true as const }
}

export function attemptLogin(db: Database.Database, submitted: string, cookies: CookieWriter) {
  const env = envPassword()
  if (env) {
    if (!timingSafeEqual(createHash('sha256').update(submitted).digest(), createHash('sha256').update(env).digest())) return { ok: false as const, message: '密码不对' }
  } else {
    const stored = storedHash(db)
    if (!stored || !verifyStored(submitted, stored)) return { ok: false as const, message: '密码不对' }
  }
  const token = randomBytes(32).toString('hex')
  db.prepare(`
    INSERT INTO meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(TOKEN_KEY, token)
  cookies.set('admin', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: WEEK,
    secure: false,
  })
  return { ok: true as const }
}

export function isAdmin(db: Database.Database, cookie: string | undefined | null) {
  if (!cookie) return false
  const row = db.prepare(`SELECT value FROM meta WHERE key = ?`).get(TOKEN_KEY) as { value?: string | null } | undefined
  const stored = row?.value
  if (!stored) return false
  const left = Buffer.from(cookie)
  const right = Buffer.from(stored)
  if (left.length !== right.length) return false
  return timingSafeEqual(left, right)
}

export function logoutAdmin(db: Database.Database, cookies: CookieDeleter) {
  db.prepare(`DELETE FROM meta WHERE key = ?`).run(TOKEN_KEY)
  cookies.delete('admin', { path: '/' })
}

export function redirectTarget(pathname: string, db: Database.Database, cookie?: string | null, method = 'GET') {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.replace(/\/+$/, '') : pathname
  if (path.startsWith('/_app/') || path.startsWith('/@') || path.startsWith('/node_modules/') || path.startsWith('/src/') || path.startsWith('/.svelte-kit/') || path === '/favicon.svg') return null
  if (!passwordConfigured(db)) {
    if (path === '/admin/setup') return null
    return '/admin/setup'
  }
  if (path === '/admin/setup') {
    if (method.toUpperCase() === 'POST') return null
    return '/admin/login'
  }
  const adminPath = path === '/admin' || path.startsWith('/admin/')
  if (adminPath && path !== '/admin/login' && !isAdmin(db, cookie)) return '/admin/login'
  return null
}
