import type { H3Event } from 'h3'
import type { z } from 'zod'
import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { isSupabaseConfigured } from '#shared/config'
import { DomainError } from '#shared/finance/errors'
import type { Database } from '#shared/types/database.types'
import { createRateLimiter, userRateRule } from './rate-limit'

export interface ApiContext {
  event: H3Event
  /** Acts as the signed-in person, so row level security always applies. */
  db: SupabaseClient<Database>
  userId: string
  email: string
}

async function requireSession(event: H3Event): Promise<ApiContext> {
  const { url, key } = useRuntimeConfig(event).public.supabase
  if (!isSupabaseConfigured(url, key)) {
    throw new DomainError('Supabase is not configured on this server.', 503)
  }
  const claims = await serverSupabaseUser(event).catch(() => null)
  if (!claims?.sub) throw new DomainError('Sign in to continue.', 401)
  const db = (await serverSupabaseClient<Database>(event)) as unknown as SupabaseClient<Database>
  // Identity comes only from the verified session, never from the request.
  return { event, db, userId: claims.sub, email: String(claims.email ?? '') }
}

const userLimit = createRateLimiter()

function limitPerUser({ event, userId }: ApiContext): void {
  const rule = userRateRule(event.method, event.path.split('?')[0]!.replace(/\/+$/, ''))
  const result = userLimit(`${userId}:${rule.name}`, rule.limit, Date.now(), rule.windowMs)
  if (!result.allowed) {
    setResponseHeader(event, 'Retry-After', result.retryAfter)
    throw new DomainError('Too many requests. Wait a moment and try again.', 429)
  }
}

/** Authenticated endpoint with consistent, non-revealing error responses. */
export function defineApiHandler<T>(handler: (context: ApiContext) => Promise<T>) {
  return defineEventHandler(async (event) => {
    try {
      setResponseHeader(event, 'Cache-Control', 'private, no-store')
      const context = await requireSession(event)
      limitPerUser(context)
      const result = await handler(context)
      return result ?? { ok: true }
    } catch (error) {
      if (error instanceof DomainError) {
        throw createError({
          statusCode: error.statusCode,
          statusMessage: 'Request failed',
          data: { message: error.message },
        })
      }
      // Log where it failed, never the payload: it contains financial data.
      const code = (error as { code?: string; name?: string }).code ?? (error as Error).name
      console.error(`[api] ${event.method} ${event.path.split('?')[0]} failed (${code})`)
      throw createError({
        statusCode: 500,
        statusMessage: 'Request failed',
        data: { message: 'Something went wrong. Please try again.' },
      })
    }
  })
}

function check<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const parsed = schema.safeParse(value)
  if (!parsed.success) {
    throw new DomainError(parsed.error.issues[0]?.message ?? 'Invalid request.', 422)
  }
  return parsed.data
}

export async function parseBody<S extends z.ZodType>(event: H3Event, schema: S) {
  const body = await readBody(event).catch(() => {
    throw new DomainError('The request body could not be read.', 400)
  })
  return check(schema, body)
}

export const parseQuery = <S extends z.ZodType>(event: H3Event, schema: S) =>
  check(schema, getQuery(event))

export function routeId(event: H3Event): string {
  const id = getRouterParam(event, 'id') ?? ''
  if (!/^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
    throw new DomainError('Not found.', 404)
  }
  return id
}
