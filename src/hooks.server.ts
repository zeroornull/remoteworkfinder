import { building, dev } from '$app/env'
import { startScheduler } from '#lib/server/schedule.ts'

export function init() {
  if (building) return
  if (dev && process.env.CRAWL_SCHEDULE !== '1') return
  if (globalThis.__remoteworkfinderScheduler) return
  globalThis.__remoteworkfinderScheduler = true
  startScheduler()
}
