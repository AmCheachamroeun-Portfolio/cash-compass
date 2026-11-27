const limit = createRateLimiter()
const SENSITIVE = /^\/api\/(me|receipts|transactions\/(import|export)|onboarding)/

export default defineEventHandler((event) => {
  setResponseHeaders(event, {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  })
  if (!import.meta.dev) {
    setResponseHeader(event, 'Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }

  const path = event.path.split('?')[0]!
  if (!path.startsWith('/api/') || path.startsWith('/api/_')) return

  // Cross-site request forgery: state changes must come from this origin.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(event.method)) {
    const origin = getRequestHeader(event, 'origin')
    const host = getRequestHost(event, { xForwardedHost: true })
    const crossSite = getRequestHeader(event, 'sec-fetch-site') === 'cross-site'
    if (crossSite || (origin && URL.parse(origin)?.host !== host)) {
      throw createError({ statusCode: 403, data: { message: 'Cross-origin request refused.' } })
    }
  }

  const sensitive = SENSITIVE.test(path)
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
  const result = limit(`${ip}:${sensitive ? path : 'api'}`, sensitive ? 20 : 300)
  if (!result.allowed) {
    setResponseHeader(event, 'Retry-After', result.retryAfter)
    throw createError({
      statusCode: 429,
      data: { message: 'Too many requests. Wait a moment and try again.' },
    })
  }
})
