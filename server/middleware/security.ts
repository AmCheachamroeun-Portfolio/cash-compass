const limit = createRateLimiter()
// Comfortably above the largest legitimate request: a 4 MB receipt or a full import.
const MAX_BODY_BYTES = 5 * 1024 * 1024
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
    // Refuse oversized bodies before any handler buffers them. A body sent without a
    // declared length cannot be checked, and browsers always declare it here.
    if (getRequestHeader(event, 'transfer-encoding')) {
      throw createError({ statusCode: 411, data: { message: 'The request size is missing.' } })
    }
    if (Number(getRequestHeader(event, 'content-length') ?? 0) > MAX_BODY_BYTES) {
      throw createError({ statusCode: 413, data: { message: 'That request is too large.' } })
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
