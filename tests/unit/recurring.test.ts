import { describe, expect, it } from 'vitest'
import {
  dueOccurrences,
  firstOccurrenceFrom,
  monthlyEquivalent,
  nextDateOnResume,
  nextDateOnSave,
  upcomingPayments,
} from '#shared/finance/recurring'
import type { RecurringRule } from '#shared/types/domain'
import { id } from './fixtures'

const rule = (patch: Partial<RecurringRule> = {}): RecurringRule => ({
  id: id(700),
  name: 'Rent',
  type: 'expense',
  amount: '100',
  accountId: id(1),
  categoryId: id(10),
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-01-31',
  endDate: null,
  nextDate: '2026-01-31',
  status: 'active',
  isSubscription: false,
  notes: '',
  ...patch,
})

describe('recurring schedules', () => {
  it('returns to the 31st after shorter months', () => {
    expect(dueOccurrences(rule(), '2026-04-30')).toEqual({
      dates: ['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'],
      nextDate: '2026-05-31',
    })
  })

  it('handles a leap-day yearly schedule', () => {
    const yearly = rule({ frequency: 'yearly', startDate: '2024-02-29', nextDate: '2024-02-29' })
    expect(dueOccurrences(yearly, '2028-03-01').dates).toEqual([
      '2024-02-29',
      '2025-02-28',
      '2026-02-28',
      '2027-02-28',
      '2028-02-29',
    ])
  })

  it('steps daily and weekly schedules by their interval', () => {
    const weekly = rule({
      frequency: 'weekly',
      interval: 2,
      startDate: '2026-03-02',
      nextDate: '2026-03-02',
    })
    expect(dueOccurrences(weekly, '2026-03-31').dates).toEqual([
      '2026-03-02',
      '2026-03-16',
      '2026-03-30',
    ])
    const daily = rule({ frequency: 'daily', interval: 3, startDate: '2026-03-01' })
    expect(firstOccurrenceFrom(daily, '2026-03-05')).toBe('2026-03-07')
  })

  it('stops at the end date', () => {
    expect(dueOccurrences(rule({ endDate: '2026-02-28' }), '2026-12-31')).toEqual({
      dates: ['2026-01-31', '2026-02-28'],
      nextDate: null,
    })
  })

  it('creates nothing while paused or before the first date', () => {
    expect(dueOccurrences(rule({ status: 'paused' }), '2026-12-31').dates).toEqual([])
    expect(dueOccurrences(rule(), '2026-01-30').dates).toEqual([])
  })

  it('processes long gaps in bounded batches', () => {
    const daily = rule({ frequency: 'daily', startDate: '2020-01-01', nextDate: '2020-01-01' })
    const batch = dueOccurrences(daily, '2026-01-01', 10)
    expect(batch.dates).toHaveLength(10)
    expect(batch.nextDate).toBe('2020-01-11')
  })

  it('never goes back over recorded dates when a schedule is edited', () => {
    const changed = { ...rule(), startDate: '2026-01-15' }
    expect(
      nextDateOnSave(changed, rule({ nextDate: '2026-04-30' }), '2026-03-31', '2026-04-10'),
    ).toBe('2026-04-15')
  })

  it('skips missed payments when resumed', () => {
    expect(nextDateOnResume(rule(), '2026-01-31', '2026-06-10')).toBe('2026-06-30')
  })

  it('compares billing cycles as a monthly cost', () => {
    expect(monthlyEquivalent('120', 'yearly', 1)).toBe('10')
    expect(monthlyEquivalent('12', 'weekly', 1)).toBe('52')
    expect(monthlyEquivalent('30', 'monthly', 3)).toBe('10')
  })

  it('lists upcoming payments in date order', () => {
    const result = upcomingPayments(
      [
        rule({ nextDate: '2026-03-31' }),
        rule({ id: id(701), frequency: 'weekly', startDate: '2026-03-20', nextDate: '2026-03-20' }),
      ],
      '2026-03-18',
      14,
    )
    expect(result.map((r) => r.date)).toEqual(['2026-03-20', '2026-03-27', '2026-03-31'])
  })
})

describe('editing a schedule', () => {
  const monthly = rule({ startDate: '2026-01-01', nextDate: '2026-12-01' })

  it('does not record a second payment for a period already covered', () => {
    const moved = { ...monthly, startDate: '2026-01-25' }
    expect(nextDateOnSave(moved, monthly, '2026-11-01', '2026-11-27')).toBe('2026-12-25')
  })

  it('keeps occurrences that are due but not yet recorded', () => {
    const waiting = { ...monthly, nextDate: '2026-11-01' }
    const weekly = { ...waiting, frequency: 'weekly' as const }
    expect(nextDateOnSave(weekly, waiting, '2026-10-01', '2026-11-27')! >= '2026-11-01').toBe(true)
  })

  it('applies a corrected start date to a schedule that has recorded nothing', () => {
    const future = rule({ startDate: '2026-12-01', nextDate: '2026-12-01' })
    const earlier = { ...future, startDate: '2026-10-01' }
    expect(nextDateOnSave(earlier, future, null, '2026-11-27')).toBe('2026-10-01')
  })

  it('skips the paused period when a schedule is turned back on in the form', () => {
    const paused = { ...monthly, status: 'paused' as const, nextDate: '2026-03-01' }
    const active = { ...paused, status: 'active' as const }
    expect(nextDateOnSave(active, paused, '2026-02-01', '2026-11-27')).toBe('2026-12-01')
  })

  it('records nothing after the end date', () => {
    const ended = rule({ endDate: '2026-02-01', nextDate: '2026-03-31' })
    expect(dueOccurrences(ended, '2026-12-31').dates).toEqual([])
  })
})
