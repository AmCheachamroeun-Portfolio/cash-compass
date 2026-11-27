import { describe, expect, it } from 'vitest'
import { sniffFileType } from '../../server/utils/files'
import { createRateLimiter, userRateRule } from '../../server/utils/rate-limit'
import { isSupabaseConfigured } from '#shared/config'

describe('upload type detection', () => {
  const bytes = (...values: number[]) => new Uint8Array(values)

  it('identifies allowed files by their content', () => {
    expect(sniffFileType(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime).toBe('image/jpeg')
    expect(sniffFileType(new TextEncoder().encode('%PDF-1.7'))?.mime).toBe('application/pdf')
    expect(sniffFileType(new TextEncoder().encode('RIFF0000WEBP'))?.mime).toBe('image/webp')
  })

  it('rejects anything else, whatever it is named', () => {
    expect(sniffFileType(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull()
    expect(sniffFileType(new TextEncoder().encode('RIFF0000WAVE'))).toBeNull()
    expect(sniffFileType(bytes())).toBeNull()
  })
})

describe('rate limiter', () => {
  it('blocks past the limit and recovers after the window', () => {
    const limit = createRateLimiter(1000)
    expect(limit('a', 2, 0).allowed).toBe(true)
    expect(limit('a', 2, 10).allowed).toBe(true)
    expect(limit('a', 2, 20)).toMatchObject({ allowed: false, retryAfter: 1 })
    expect(limit('b', 2, 20).allowed).toBe(true)
    expect(limit('a', 2, 1001).allowed).toBe(true)
  })

  it('limits password checks far more tightly than ordinary requests', () => {
    expect(userRateRule('DELETE', '/api/me')).toMatchObject({ limit: 5, windowMs: 900_000 })
    expect(userRateRule('GET', '/api/workspace').name).toBe('read')
    expect(userRateRule('POST', '/api/transactions').name).toBe('write')
    expect(userRateRule('POST', '/api/transactions/import').limit).toBeLessThan(20)
  })
})

describe('configuration', () => {
  it('treats placeholders as not configured', () => {
    expect(isSupabaseConfigured('', '')).toBe(false)
    expect(
      isSupabaseConfigured(
        'https://your-project-id.supabase.co',
        'your-supabase-publishable-or-anon-key',
      ),
    ).toBe(false)
    expect(isSupabaseConfigured('https://unconfigured.invalid', 'unconfigured')).toBe(false)
    expect(isSupabaseConfigured('https://abcdefgh.supabase.co', 'sb_publishable_abc123')).toBe(true)
  })
})
