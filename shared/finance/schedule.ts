import type { Account, ISODate, Money, RecurringRule, Transaction } from '../types/domain'
import { MAX_RECURRING_PER_RUN } from './constants'
import { shiftDays } from './dates'
import { firstOccurrenceFrom } from './recurring'

/** An occurrence a schedule is still going to record. */
export interface ScheduledEntry {
  rule: RecurringRule
  date: ISODate
  /** Its date has passed or is today, but nothing has been recorded yet. */
  due: boolean
}

const occurrenceKey = (ruleId: string, date: ISODate) => `${ruleId}:${date}`

/**
 * What active schedules will record up to `to`. Occurrences already in `transactions`
 * are left out, so an amount is never counted both as recorded and as expected.
 * Schedules on archived accounts record nothing and are skipped.
 */
export function scheduledEntries(
  rules: RecurringRule[],
  accounts: Pick<Account, 'id' | 'archivedAt'>[],
  transactions: Pick<Transaction, 'recurringId' | 'occurrenceDate'>[],
  today: ISODate,
  to: ISODate,
): ScheduledEntry[] {
  const archived = new Set(accounts.filter((a) => a.archivedAt).map((a) => a.id))
  const recorded = new Set(
    transactions
      .filter((t) => t.recurringId && t.occurrenceDate)
      .map((t) => occurrenceKey(t.recurringId!, t.occurrenceDate!)),
  )
  const entries: ScheduledEntry[] = []
  for (const rule of rules) {
    if (rule.status !== 'active' || archived.has(rule.accountId)) continue
    let date = rule.nextDate
    for (let i = 0; date && date <= to && i < MAX_RECURRING_PER_RUN; i++) {
      if (rule.endDate && date > rule.endDate) break
      if (!recorded.has(occurrenceKey(rule.id, date))) {
        entries.push({ rule, date, due: date <= today })
      }
      date = firstOccurrenceFrom(rule, shiftDays(date, 1))
    }
  }
  return entries.sort(
    (a, b) => a.date.localeCompare(b.date) || a.rule.name.localeCompare(b.rule.name),
  )
}

/** Amount a scheduled entry adds to its account: negative for money going out. */
export const signedAmount = (rule: Pick<RecurringRule, 'type' | 'amount'>): Money =>
  rule.type === 'income' ? rule.amount : `-${rule.amount}`
