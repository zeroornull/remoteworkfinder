import { fail, redirect } from '@sveltejs/kit'
import { runAll } from '#lib/crawl/run.ts'
import { isAdmin, logoutAdmin } from '#lib/server/admin-auth.ts'
import { adminSnapshot, requestManualCrawl } from '#lib/server/crawl-admin.ts'
import { openDb } from '#lib/server/db/client.ts'

export function load() {
  return adminSnapshot(openDb())
}

export const actions = {
  crawl: async ({ cookies }: { cookies: { get: (name: string) => string | undefined } }) => {
    const db = openDb()
    if (!isAdmin(db, cookies.get('admin'))) redirect(303, '/admin/login')
    const result = requestManualCrawl(db, runAll)
    if (result.status === 409) return fail(409, { message: '已有抓取在进行' })
    return { started: true }
  },
  logout: async ({ cookies }: { cookies: { delete: (name: string, options: { path: string }) => void } }) => {
    logoutAdmin(openDb(), cookies)
    redirect(303, '/admin/login')
  },
}
