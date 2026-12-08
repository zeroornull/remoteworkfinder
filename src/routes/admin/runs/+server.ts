import { json } from '@sveltejs/kit'
import { isAdmin } from '#lib/server/admin-auth.ts'
import { adminSnapshot } from '#lib/server/crawl-admin.ts'
import { openDb } from '#lib/server/db/client.ts'

export function GET({ cookies }: { cookies: { get: (name: string) => string | undefined } }) {
  const db = openDb()
  if (!isAdmin(db, cookies.get('admin'))) return new Response(null, { status: 401 })
  return json(adminSnapshot(db))
}
