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
  ): { allowed: boolean; retryAfter: number } => {
    let entry = hits.get(key)
    if (!entry || entry.resets <= now) {
      if (hits.size >= maxKeys) {
        for (const [k, v] of hits) if (v.resets <= now) hits.delete(k)
        if (hits.size >= maxKeys) hits.clear()
      }
      entry = { count: 0, resets: now + windowMs }
      hits.set(key, entry)
    }
    entry.count += 1
    return { allowed: entry.count <= limit, retryAfter: Math.ceil((entry.resets - now) / 1000) }
  }
}
