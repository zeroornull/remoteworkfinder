import { error } from '@sveltejs/kit'
import { guideBySlug } from '#lib/guides/content.ts'
import { resolveGuide } from '#lib/server/guides.ts'
import { openDb } from '#lib/server/db/client.ts'
import { catalogUpdatedAt } from '#lib/server/db/catalog.ts'

export function load({ params }: { params: { slug: string } }) {
  const found = guideBySlug(params.slug)
  if (!found) error(404, '没有这篇指南')
  const db = openDb()
  return {
    guide: resolveGuide(db, found),
    updatedAt: catalogUpdatedAt(db),
  }
}
