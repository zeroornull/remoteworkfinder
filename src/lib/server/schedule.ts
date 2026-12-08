import { Queue, Worker } from 'bullmq'
import { runAll } from '../crawl/run.ts'
import { sources } from '../crawl/crawl.ts'
import { openDb } from './db/client.ts'
import { createRedis } from './lock.ts'

const TWENTY_HOURS = 20 * 60 * 60 * 1000

export function shouldCatchUp(lastSuccessAt: string | null, now: number) {
  if (lastSuccessAt == null || String(lastSuccessAt).trim() === '') return true
  const parsed = Date.parse(lastSuccessAt)
  if (Number.isNaN(parsed)) return true
  return now - parsed > TWENTY_HOURS
}

function logSchedulerFailure(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`scheduler failed=${message}\n`)
}

export function startScheduler() {
  try {
    const connection = createRedis()
    const workerConnection = createRedis()
    connection.on('error', logSchedulerFailure)
    workerConnection.on('error', logSchedulerFailure)
    const queue = new Queue('remoteworkfinder', { connection })
    const worker = new Worker('remoteworkfinder', async () => {
      const result = await runAll()
      if (result.skipped) throw new Error('crawl skipped')
      if (result.failures.length === Object.keys(sources).length) throw new Error('every source failed')
    }, { connection: workerConnection, concurrency: 1 })
    worker.on('failed', (_job, error) => {
      process.stderr.write(`crawl job failed=${error.message}\n`)
    })
    worker.on('error', logSchedulerFailure)
    queue.on('error', logSchedulerFailure)
    void queue.upsertJobScheduler(
      'daily',
      { pattern: '0 8 * * *', tz: 'Asia/Shanghai' },
      { name: 'all', data: {} },
    ).catch(logSchedulerFailure)
    void enqueueCatchUp(queue).catch(logSchedulerFailure)
  } catch (error: unknown) {
    logSchedulerFailure(error)
  }
}

async function enqueueCatchUp(queue: Queue) {
  const db = openDb()
  const row = db.prepare<[], { value: string | null }>(`SELECT value FROM meta WHERE key = 'last_success_at'`).get()
  if (!shouldCatchUp(row?.value ?? null, Date.now())) return
  await queue.add('all', {}, {
    jobId: 'catch-up',
    removeOnComplete: true,
    removeOnFail: true,
  })
}
