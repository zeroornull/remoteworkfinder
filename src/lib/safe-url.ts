/** http(s) only. Rejected values must never reach href/src. */
export function httpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  let protocol: string
  try {
    protocol = new URL(trimmed).protocol
  } catch {
    return null
  }
  return protocol === 'http:' || protocol === 'https:' ? trimmed : null
}
