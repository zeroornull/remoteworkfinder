import { readFileSync } from 'node:fs'
import { crawl, sources } from './lib/crawl/crawl.ts'
import { runAll } from './lib/crawl/run.ts'

function usage() {
  return `用法: node --experimental-strip-types src/cli.ts <source|all> [--limit N] [--rejected] [--rates file] [--today YYYY-MM-DD] [--url URL]
source: ${Object.keys(sources).join(' ')} all
不传 --limit 就输出全部留下的记录。all 把每个源留下的记录合并进 SQLite，这次没见到的旧记录保留，见到的写上 lastSeen。电鸭、Rebase、V2EX 翻到早于 90 天为止；程序员客栈翻完列表；Jobicy 按 cursor 翻到 90 天；OneForma 不传 --url 就读站点地图。`
}

function loadRates(path) {
  const data = JSON.parse(readFileSync(path, 'utf8'))
  return data.rates || data
}

function parseArgs(argv: string[]) {
  const opts: {
    urls: string[]
    limit: number
    rejected: boolean
    rates: unknown
    today: string | null
    help?: boolean
    source?: string
  } = { urls: [], limit: Infinity, rejected: false, rates: null, today: null }
  const positionals = []
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--rejected') opts.rejected = true
    else if (arg === '--limit') opts.limit = Number(argv[++i])
    else if (arg === '--rates') opts.rates = loadRates(argv[++i])
    else if (arg === '--today') opts.today = argv[++i]
    else if (arg === '--url') opts.urls.push(argv[++i])
    else if (arg === '--help' || arg === '-h') opts.help = true
    else if (arg === '--') continue
    else if (arg.startsWith('--')) throw new Error(`未知参数 ${arg}`)
    else positionals.push(arg)
  }
  opts.source = positionals[0] || ''
  return opts
}

export async function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv)
  if (opts.help || !opts.source) {
    process.stderr.write(`${usage()}\n`)
    return opts.help ? 0 : 2
  }
  if (opts.limit !== Infinity && (!Number.isInteger(opts.limit) || opts.limit < 1)) {
    return 2
  }
  if (opts.source === 'all') {
    const result = await runAll({
      ...(opts.today ? { today: opts.today } : {}),
      ...(opts.rates ? { rates: opts.rates } : {}),
    })
    if (!result.skipped && result.failures.length === Object.keys(sources).length) return 1
    return 0
  }
  const result = await crawl(opts.source, opts)
  for (const row of result.kept) process.stdout.write(`${JSON.stringify(row)}\n`)
  for (const row of result.rejected) process.stdout.write(`${JSON.stringify(row)}\n`)
  const counts = result.counts
  process.stderr.write(`${opts.source} scanned=${counts.scanned} kept=${counts.kept} rejected=${counts.rejected} shown=${result.kept.length}\n`)
  return 0
}

if (process.argv[1] && process.argv[1].endsWith('cli.ts')) {
  main().then((code) => {
    process.exitCode = code
  }).catch((error) => {
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
  })
}
