/**
 * Fixed-window limiter kept in memory. It slows abuse against a single server
 * instance; serverless deployments should add a shared limiter or platform rules.
 */
export function createRateLimiter(windowMs = 60_000, maxKeys = 10_000) {
  const hits = new Map<string, { count: number; resets: number }>()
  return (
    key: string,
    limit: number,
    now = Date.now(),
    window = windowMs,
  ): { allowed: boolean; retryAfter: number } => {
    let entry = hits.get(key)
    if (!entry || entry.resets <= now) {
      if (hits.size >= maxKeys) {
        for (const [k, v] of hits) if (v.resets <= now) hits.delete(k)
        if (hits.size >= maxKeys) hits.clear()
      }
      entry = { count: 0, resets: now + window }
      hits.set(key, entry)
    }
    entry.count += 1
    return { allowed: entry.count <= limit, retryAfter: Math.ceil((entry.resets - now) / 1000) }
  }
}

export interface RateRule {
  /** Requests sharing a name share a counter. */
  name: string
  limit: number
  windowMs: number
}

const MINUTE = 60_000

/**
 * Limits for a signed-in person. They are keyed by the verified user id, so unlike
 * address-based limits they cannot be avoided by changing request headers.
 */
export function userRateRule(method: string, path: string): RateRule {
  const rule = (name: string, limit: number, windowMs = MINUTE) => ({ name, limit, windowMs })
  const read = method === 'GET' || method === 'HEAD'
  // Each attempt checks a password.
  if (path === '/api/me' && !read) return rule('delete-account', 5, 15 * MINUTE)
  if (path === '/api/receipts' && method === 'POST') return rule('upload', 30)
  if (path === '/api/transactions/import') return rule('import', 10)
  if (path === '/api/transactions/export') return rule('export', 20)
  return read ? rule('read', 600) : rule('write', 180)
}
