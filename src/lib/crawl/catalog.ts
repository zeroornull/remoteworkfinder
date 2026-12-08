// @ts-nocheck
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

export const CATALOG_PATH = 'data/catalog.json'

export function mergeCatalog(previous, rows, today) {
  const records = { ...(previous?.records || {}) }
  for (const row of rows) {
    if (!row?.id) continue
    records[row.id] = { ...row, lastSeen: today }
  }
  return { updatedAt: today, records }
}

export async function loadCatalog(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return { updatedAt: null, records: {} }
    throw error
  }
}

export async function saveCatalog(path, catalog) {
  await mkdir(dirname(path), { recursive: true })
  const temp = `${path}.tmp`
  await writeFile(temp, `${JSON.stringify(catalog)}\n`)
  await rename(temp, path)
}
