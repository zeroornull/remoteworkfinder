import Redis from 'ioredis'

const KEY = 'remoteworkfinder:crawl-lock'
const RELEASE = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end"
const REFRESH = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('expire', KEYS[1], ARGV[2]) else return 0 end"
export function createRedis(overrides?: { retryStrategy?: (times: number) => number | null }) {
  return new Redis(process.env.REDIS_URL || 'redis://127.0.0.1:6379', {
    maxRetriesPerRequest: null,
    ...overrides,
  })
}

export function redisLock(redis: Redis) {
  const value = crypto.randomUUID()
  return {
    token: value,
    async refresh() {
      const result = await redis.eval(REFRESH, 1, KEY, value, '7200')
      return Number(result) === 1
    },
    async acquire() {
      const ok = await redis.set(KEY, value, 'EX', 7200, 'NX')
      if (ok !== 'OK') return null
      return async function release() {
        await redis.eval(RELEASE, 1, KEY, value)
      }
    },
  }
}
