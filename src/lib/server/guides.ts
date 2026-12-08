import { httpUrl } from '#lib/safe-url.ts'
import { listGuideJobs } from '#lib/server/db/catalog.ts'

const LABELS = { jobs: '海外远程', domestic: '国内远程' }

export function resolveGuide(db, guide) {
  return {
    ...guide,
    blocks: guide.blocks.map((block) => {
      if (block.kind !== 'jobs') return block
      const groups = block.catalogs.map((catalog) => {
        const { rows, total } = listGuideJobs(db, {
          categories: block.categories,
          catalog,
          limit: 20,
        })
        return {
          catalog,
          label: LABELS[catalog],
          total,
          rows: rows.map((row) => ({ ...row, url: httpUrl(row.url) })),
          more: `/?catalog=${catalog}&category=${block.categories.join(',')}`,
        }
      })
      return { kind: 'jobs', groups }
    }),
  }
}
