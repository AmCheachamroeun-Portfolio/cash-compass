import { addDays, addMonths, addWeeks, addYears, differenceInCalendarMonths } from 'date-fns'
import Big from 'big.js'
import type { Frequency, ISODate, Money, RecurringRule } from '../types/domain'
import { MAX_RECURRING_PER_RUN } from './constants'
import { daysBetween, parseDate, shiftDays, toISODate } from './dates'
import { toMoney } from './money'

type Schedule = Pick<RecurringRule, 'startDate' | 'frequency' | 'interval' | 'endDate'>

const ADD: Record<Frequency, (date: Date, amount: number) => Date> = {
  daily: addDays,
  weekly: addWeeks,
  monthly: addMonths,
  yearly: addYears,
}

/**
 * The n-th occurrence, always measured from the start date so a schedule on the 31st
 * returns to the 31st after a shorter month.
 */
export function occurrenceAt(schedule: Schedule, n: number): ISODate {
  return toISODate(ADD[schedule.frequency](parseDate(schedule.startDate), n * schedule.interval))
}

/** First occurrence on or after `date`, or `null` if the schedule has ended by then. */
export function firstOccurrenceFrom(schedule: Schedule, date: ISODate): ISODate | null {
  let n = 0
  if (date > schedule.startDate) {
    if (schedule.frequency === 'daily' || schedule.frequency === 'weekly') {
      const step = (schedule.frequency === 'daily' ? 1 : 7) * schedule.interval
      n = Math.floor(daysBetween(schedule.startDate, date) / step)
    } else {
      const step = (schedule.frequency === 'monthly' ? 1 : 12) * schedule.interval
      const months = differenceInCalendarMonths(parseDate(date), parseDate(schedule.startDate))
      n = Math.max(0, Math.floor(months / step) - 1)
    }
  }
  let candidate = occurrenceAt(schedule, n)
  while (candidate < date) candidate = occurrenceAt(schedule, ++n)
  return schedule.endDate && candidate > schedule.endDate ? null : candidate
}

/** Occurrences that are due up to and including `today`, plus where the schedule continues. */
export function dueOccurrences(
  rule: RecurringRule,
  today: ISODate,
  limit = MAX_RECURRING_PER_RUN,
): { dates: ISODate[]; nextDate: ISODate | null } {
  const dates: ISODate[] = []
  let next = rule.nextDate
  if (rule.status !== 'active') return { dates, nextDate: next }
  while (next && next <= today && dates.length < limit) {
    dates.push(next)
    next = firstOccurrenceFrom(rule, shiftDays(next, 1))
  }
  return { dates, nextDate: next }
}

/** Where a new or edited schedule should continue, never repeating recorded occurrences. */
export function scheduleNextDate(schedule: Schedule, lastRecorded: ISODate | null): ISODate | null {
  return firstOccurrenceFrom(
    schedule,
    lastRecorded ? shiftDays(lastRecorded, 1) : schedule.startDate,
  )
}

/** Average cost per month, for comparing subscriptions billed on different cycles. */
export function monthlyEquivalent(amount: Money, frequency: Frequency, interval: number): Money {
  const perYear: Record<Frequency, number> = { daily: 365, weekly: 52, monthly: 12, yearly: 1 }
  return toMoney(
    new Big(amount)
      .times(perYear[frequency])
      .div(12 * interval)
      .round(4),
  )
}

export interface UpcomingPayment {
  rule: RecurringRule
  date: ISODate
}

/** Active occurrences falling within the next `days` days, soonest first. */
export function upcomingPayments(
  rules: RecurringRule[],
  today: ISODate,
  days = 30,
): UpcomingPayment[] {
  const horizon = shiftDays(today, days)
  const upcoming: UpcomingPayment[] = []
  for (const rule of rules) {
    if (rule.status !== 'active') continue
    let date = rule.nextDate
    for (let i = 0; date && date <= horizon && i < 62; i++) {
      upcoming.push({ rule, date })
      date = firstOccurrenceFrom(rule, shiftDays(date, 1))
    }
  }
  return upcoming.sort((a, b) => a.date.localeCompare(b.date))
}

export function describeFrequency(frequency: Frequency, interval: number): string {
  const unit = { daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' }[frequency]
  return interval === 1
    ? frequency.charAt(0).toUpperCase() + frequency.slice(1)
    : `Every ${interval} ${unit}s`
}

const later = (a: ISODate, b: ISODate) => (a > b ? a : b)

/** Next date after creating or editing a schedule. */
export function nextDateOnSave(
  input: Schedule,
  existing: RecurringRule | null,
  lastRecorded: ISODate | null,
): ISODate | null {
  const unchanged =
    existing &&
    existing.startDate === input.startDate &&
    existing.frequency === input.frequency &&
    existing.interval === input.interval
  if (unchanged && existing.nextDate) return firstOccurrenceFrom(input, existing.nextDate)
  return scheduleNextDate(input, lastRecorded)
}

/** Resuming a paused schedule skips whatever fell due while it was paused. */
export function nextDateOnResume(
  rule: Schedule,
  lastRecorded: ISODate | null,
  today: ISODate,
): ISODate | null {
  const after = lastRecorded ? later(shiftDays(lastRecorded, 1), today) : today
  return firstOccurrenceFrom(rule, after)
}
