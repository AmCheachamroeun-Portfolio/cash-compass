import type { PostgrestError } from '@supabase/supabase-js'
import { DomainError } from '#shared/finance/errors'

export interface DbMessages {
  duplicate?: string
  reference?: string
}

export function dbError(error: PostgrestError, messages: DbMessages = {}): Error {
  switch (error.code) {
    case '23505':
      return new DomainError(messages.duplicate ?? 'That already exists.', 409)
    case '23503':
      return new DomainError(messages.reference ?? 'A related record is missing or in use.', 409)
    case '23514': {
      // Messages raised by our own triggers are written for people; constraint names are not.
      const generic = error.message.includes('constraint')
      return new DomainError(generic ? 'Some values are not allowed.' : `${error.message}.`, 422)
    }
    case 'P0002':
    case 'PGRST116':
      return new DomainError('That record could not be found.', 404)
    case '42501':
      return new DomainError('You do not have access to that.', 403)
    // A table, column or function this version needs is not in the database yet.
    case '42703':
    case '42P01':
    case 'PGRST202':
    case 'PGRST204':
    case 'PGRST205':
      return new DomainError(
        'The database is missing the latest update. Apply the new migrations, then try again.',
        503,
      )
    default:
      return Object.assign(new Error('Database request failed'), { code: error.code })
  }
}

type Result<T> = { data: T; error: PostgrestError | null }

export async function unwrap<T>(
  query: PromiseLike<Result<T>>,
  messages?: DbMessages,
): Promise<NonNullable<T>> {
  const { data, error } = await query
  if (error) throw dbError(error, messages)
  return data as NonNullable<T>
}

/** For updates and deletes: fails when row level security or the id matched nothing. */
export async function affected(
  query: PromiseLike<Result<unknown[] | null>>,
  messages?: DbMessages,
): Promise<void> {
  const rows = await unwrap(query, messages)
  if (!rows.length) throw new DomainError('That record could not be found.', 404)
}

const PAGE = 1000

/** Reads past PostgREST's row cap. The query must have a stable order. */
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<Result<T[] | null>>,
  limit = 100_000,
): Promise<T[]> {
  const rows: T[] = []
  while (rows.length < limit) {
    const batch = await unwrap(page(rows.length, rows.length + PAGE - 1))
    rows.push(...batch)
    if (batch.length < PAGE) break
  }
  return rows
}
