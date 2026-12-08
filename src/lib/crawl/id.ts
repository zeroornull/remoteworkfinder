// @ts-nocheck
import { createHash } from 'node:crypto'

export function sha256Hex(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

/** Jobicy hashes the URL with the query stripped. WWR hashes the feed URL, query included. */
export function feedId(prefix, url) {
  return `${prefix}-${sha256Hex(url).slice(0, 20)}`
}

export function jobicyId(url) {
  const clean = String(url).split('#')[0].split('?')[0]
  return feedId('jobicy', clean)
}

export function wwrId(url) {
  return feedId('wwr', url)
}

/** Lever, Ashby, Greenhouse: sha256(`${vendor}:${board}:${upstreamId}`) first 24 hex chars. */
export function atsId(vendor, board, upstreamId) {
  return sha256Hex(`${vendor}:${board}:${upstreamId}`).slice(0, 24)
}

export function oneformaId(wpJobId) {
  return `oneforma-${wpJobId}`
}
