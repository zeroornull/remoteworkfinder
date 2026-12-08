// @ts-nocheck
const UA = 'remoteworkfinder/1.0 (public job catalog; credits each source)'

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function getText(url, { timeoutMs = 25000, accept } = {}) {
  let last
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    try {
      let res
      try {
        res = await fetch(url, {
          headers: { 'user-agent': UA, accept: accept || '*/*' },
          signal: ctrl.signal,
        })
      } catch (error) {
        last = error
        continue
      }
      if (res.status === 429 || res.status >= 500) {
        last = new Error(`HTTP ${res.status} ${url}`)
        if (res.body) {
          try {
            await res.body.cancel()
          } catch {
            // ignore a cancel failure
          }
        }
        continue
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
      return await res.text()
    } finally {
      clearTimeout(timer)
    }
  }
  throw last
}
