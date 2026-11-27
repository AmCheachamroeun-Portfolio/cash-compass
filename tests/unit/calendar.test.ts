import { describe, expect, it } from 'vitest'
import { calendarEvents, monthGrid } from '#shared/finance/calendar'
import { parseDate } from '#shared/finance/dates'
import type { RecurringRule } from '#shared/types/domain'
import { account, goal, id, march, transaction } from './fixtures'

const today = '2026-03-10'

const rule = (patch: Partial<RecurringRule> = {}): RecurringRule => ({
  id: id(700),
  name: 'Streaming',
  type: 'expense',
  amount: '12.99',
  accountId: id(1),
  categoryId: id(10),
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-03-15',
  endDate: null,
  nextDate: '2026-03-15',
  status: 'active',
  isSubscription: false,
  notes: '',
  ...patch,
})

const source = (patch: Partial<Parameters<typeof calendarEvents>[0]> = {}) => ({
  accounts: [account(1)],
  recurring: [],
  goals: [],
  contributions: [],
  ...patch,
})

describe('month grid', () => {
  it('covers whole weeks from Monday to Sunday', () => {
    // November 2026 starts on a Sunday and ends on a Monday.
    expect(monthGrid('2026-11')).toEqual({ from: '2026-10-26', to: '2026-12-06' })
    // February 2027 starts on a Monday and ends on a Sunday.
    expect(monthGrid('2027-02')).toEqual({ from: '2027-02-01', to: '2027-02-28' })
  })

  it('always begins on a Monday, across years and leap days', () => {
    for (const month of ['2026-01', '2028-02', '2026-12']) {
      const { from, to } = monthGrid(month)
      expect(parseDate(from).getDay()).toBe(1)
      expect(parseDate(to).getDay()).toBe(0)
    }
    expect(monthGrid('2028-02').to).toBe('2028-03-05')
  })
})

describe('calendar events', () => {
  it('separates what happened from what is still to come', () => {
    const ledger = [
      transaction({ date: '2026-03-02' }),
      transaction({ date: '2026-03-20' }),
      transaction({ date: '2026-04-01' }),
    ]
    const events = calendarEvents(source({ recurring: [rule()] }), ledger, march, today)
    expect(events.map((e) => [e.date, e.status])).toEqual([
      ['2026-03-02', 'recorded'],
      ['2026-03-15', 'scheduled'],
      ['2026-03-20', 'planned'],
    ])
  })

  it('shows a recorded occurrence once and marks subscriptions', () => {
    const subscription = rule({ isSubscription: true })
    const recorded = transaction({
      recurringId: subscription.id,
      occurrenceDate: '2026-03-15',
      date: '2026-03-15',
    })
    const events = calendarEvents(
      source({ recurring: [subscription] }),
      [recorded],
      { from: '2026-03-01', to: '2026-04-30' },
      '2026-03-16',
    )
    expect(events.map((e) => [e.date, e.kind, e.status])).toEqual([
      ['2026-03-15', 'subscription', 'recorded'],
      ['2026-04-15', 'subscription', 'scheduled'],
    ])
  })

  it('flags a passed occurrence that was never recorded', () => {
    const overdue = rule({ startDate: '2026-03-05', nextDate: '2026-03-05' })
    const events = calendarEvents(source({ recurring: [overdue] }), [], march, today)
    expect(events.map((e) => [e.date, e.status])).toEqual([['2026-03-05', 'due']])
  })

  it('places goal deadlines inside the range and says whether they were reached', () => {
    const goals = [
      goal({ targetDate: '2026-03-31' }),
      goal({ id: id(601), targetAmount: '100', targetDate: '2026-03-01' }),
      goal({ id: id(602), targetDate: null }),
      goal({ id: id(603), targetDate: '2026-04-01' }),
    ]
    const events = calendarEvents(source({ goals }), [], march, today)
    expect(events.map((e) => [e.date, e.kind, e.completed])).toEqual([
      ['2026-03-01', 'goal', true],
      ['2026-03-31', 'goal', false],
    ])
  })
})
