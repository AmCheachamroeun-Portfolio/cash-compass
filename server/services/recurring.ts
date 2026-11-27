import { daysBetween, todayISO } from '#shared/finance/dates'
import { DomainError } from '#shared/finance/errors'
import { dueOccurrences, nextDateOnResume, nextDateOnSave } from '#shared/finance/recurring'
import { checkRecurring } from '#shared/finance/rules'
import type { RecurringInput } from '#shared/schemas'
import type { RecurringRule } from '#shared/types/domain'
import type { ApiContext } from '../utils/api'
import { affected, unwrap } from '../utils/db'
import { COLUMNS, toRecurring, type Row } from './mappers'
import { listAccounts, listCategories } from './reference'

/** The browser knows the person's calendar date; accept it only within a day of the server's. */
export function assertPlausibleToday(today: string): string {
  if (Math.abs(daysBetween(todayISO(), today)) > 1) {
    throw new DomainError('Check the date and time on your device.')
  }
  return today
}

async function findRule({ db }: ApiContext, id: string): Promise<RecurringRule> {
  const row = await unwrap(
    db.from('recurring_transactions').select(COLUMNS.recurring).eq('id', id).maybeSingle(),
  ).catch(() => null)
  if (!row) throw new DomainError('That schedule could not be found.', 404)
  return toRecurring(row as unknown as Row)
}

async function lastRecorded({ db }: ApiContext, ruleId: string): Promise<string | null> {
  const rows = await unwrap(
    db
      .from('transactions')
      .select('occurrence_date')
      .eq('recurring_id', ruleId)
      .order('occurrence_date', { ascending: false })
      .limit(1),
  )
  return rows[0]?.occurrence_date ?? null
}

export async function saveRecurring(context: ApiContext, input: RecurringInput, id?: string) {
  const [accounts, categories, existing] = await Promise.all([
    listAccounts(context),
    listCategories(context),
    id ? findRule(context, id) : null,
  ])
  checkRecurring(input, accounts, categories)
  const nextDate = nextDateOnSave(
    input,
    existing,
    existing ? await lastRecorded(context, existing.id) : null,
    todayISO(),
  )
  const row = {
    name: input.name,
    type: input.type,
    amount: input.amount,
    account_id: input.accountId,
    category_id: input.categoryId,
    frequency: input.frequency,
    interval_count: input.interval,
    start_date: input.startDate,
    end_date: input.endDate,
    next_date: nextDate,
    status: input.status,
    is_subscription: input.isSubscription,
    notes: input.notes,
  }
  const table = context.db.from('recurring_transactions')
  if (id) await affected(table.update(row).eq('id', id).select('id'))
  else await unwrap(table.insert(row))
}

export async function setRecurringStatus(
  context: ApiContext,
  id: string,
  status: RecurringRule['status'],
  today: string,
) {
  assertPlausibleToday(today)
  const rule = await findRule(context, id)
  const changes: { status: string; next_date?: string | null } = { status }
  if (status === 'active' && rule.status === 'paused') {
    const accounts = await listAccounts(context)
    if (accounts.find((a) => a.id === rule.accountId)?.archivedAt) {
      throw new DomainError('Restore the account before resuming this schedule.')
    }
    changes.next_date = nextDateOnResume(rule, await lastRecorded(context, id), today)
  }
  await affected(
    context.db.from('recurring_transactions').update(changes).eq('id', id).select('id'),
  )
}

export const deleteRecurring = ({ db }: ApiContext, id: string) =>
  affected(db.from('recurring_transactions').delete().eq('id', id).select('id'))

/**
 * Records everything that has fallen due. Idempotent: `apply_recurring` locks each
 * rule, checks it has not moved on, and a unique index rejects repeated occurrences.
 * A scheduled job could call the same routine later (see README).
 */
export async function processRecurring(context: ApiContext, today: string) {
  assertPlausibleToday(today)
  const [rows, accounts] = await Promise.all([
    unwrap(
      context.db
        .from('recurring_transactions')
        .select(COLUMNS.recurring)
        .eq('status', 'active')
        .lte('next_date', today),
    ),
    listAccounts(context),
  ])
  const archived = new Set(accounts.filter((a) => a.archivedAt).map((a) => a.id))
  let created = 0
  let failure: unknown
  for (const rule of (rows as unknown as Row[]).map(toRecurring)) {
    if (archived.has(rule.accountId)) continue
    const { dates, nextDate } = dueOccurrences(rule, today)
    if (!dates.length) continue
    try {
      created += await unwrap(
        context.db.rpc('apply_recurring', {
          p_rule: rule.id,
          p_expected_next: rule.nextDate!,
          p_dates: dates,
          p_next: nextDate,
        }),
      )
    } catch (error) {
      // One schedule that cannot be recorded must not hold back the others.
      failure = error
    }
  }
  if (failure && !created) throw failure
  return { created }
}
