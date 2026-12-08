import { building, dev } from '$app/env'
import { redirect, type Handle } from '@sveltejs/kit'
import { redirectTarget } from '#lib/server/admin-auth.ts'
import { openDb } from '#lib/server/db/client.ts'
import { startScheduler } from '#lib/server/schedule.ts'

export function init() {
  if (building) return
  if (dev && process.env.CRAWL_SCHEDULE !== '1') return
  if (globalThis.__remoteworkfinderScheduler) return
  globalThis.__remoteworkfinderScheduler = true
  startScheduler()
}

export const handle: Handle = async ({ event, resolve }) => {
  if (building) return resolve(event)
  const target = redirectTarget(event.url.pathname, openDb(), event.cookies.get('admin'), event.request.method)
  if (target) redirect(303, target)
  return resolve(event)
}
