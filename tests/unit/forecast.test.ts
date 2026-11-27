import { describe, expect, it } from 'vitest'
import { processRecurring, toWorkspace } from '#shared/demo/engine'
import { createDemoState } from '#shared/demo/seed'
import { buildForecast } from '#shared/finance/forecast'
import { netWorth, withBalances } from '#shared/finance/ledger'
import { scheduledEntries } from '#shared/finance/schedule'
import type { Account, RecurringRule, Transaction, Workspace } from '#shared/types/domain'
import { account, id, transaction } from './fixtures'

const today = '2026-03-10'

const rule = (n: number, patch: Partial<RecurringRule> = {}): RecurringRule => ({
  id: id(700 + n),
  name: `Rule ${n}`,
  type: 'expense',
  amount: '100',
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

function source(
  accounts: Account[],
  ledger: Transaction[],
  recurring: RecurringRule[] = [],
  patch: Partial<Workspace> = {},
) {
  return {
    accounts: withBalances(accounts, ledger),
    recurring,
    rates: [],
    preferences: {
      currency: 'USD' as const,
      theme: 'system' as const,
      dateFormat: 'medium' as const,
      defaultMonthlyBudget: null,
    },
    ...patch,
  }
}

describe('scheduled entries', () => {
  it('leaves out occurrences that are already recorded', () => {
    const recorded = transaction({
      recurringId: id(701),
      occurrenceDate: '2026-03-15',
      date: '2026-03-15',
    })
    const entries = scheduledEntries([rule(1)], [account(1)], [recorded], today, '2026-05-31')
    expect(entries.map((e) => e.date)).toEqual(['2026-04-15', '2026-05-15'])
  })

  it('stops at the end date and skips paused schedules and archived accounts', () => {
    const rules = [
      rule(1, { endDate: '2026-04-20' }),
      rule(2, { status: 'paused' }),
      rule(3, { accountId: id(2) }),
    ]
    const accounts = [account(1), account(2, { archivedAt: '2026-01-01T00:00:00Z' })]
    const entries = scheduledEntries(rules, accounts, [], today, '2026-12-31')
    expect(entries.map((e) => [e.rule.name, e.date])).toEqual([
      ['Rule 1', '2026-03-15'],
      ['Rule 1', '2026-04-15'],
    ])
  })
})

describe('cash flow forecast', () => {
  it('starts from today and ignores entries dated later until their day', () => {
    const ledger = [
      transaction({ amount: '40', date: '2026-03-01' }),
      transaction({ amount: '60', date: '2026-03-20' }),
    ]
    const accounts = [account(1, { initialBalance: '500' })]
    const result = buildForecast(source(accounts, ledger), ledger, today, 30)
    expect(result.startBalance).toBe('460')
    expect(result.points.find((p) => p.date === '2026-03-19')!.balance).toBe('460')
    expect(result.points.find((p) => p.date === '2026-03-20')!.balance).toBe('400')
    expect(result.endBalance).toBe('400')
    expect(result.points).toHaveLength(31)
  })

  it('adds scheduled income and expenses and finds the lowest day', () => {
    const rules = [
      rule(1, { amount: '700' }),
      rule(2, {
        type: 'income',
        amount: '1000',
        startDate: '2026-03-25',
        nextDate: '2026-03-25',
      }),
    ]
    const accounts = [account(1, { initialBalance: '500' })]
    const result = buildForecast(source(accounts, [], rules), [], today, 30)
    expect(result.income).toBe('1000')
    expect(result.expense).toBe('700')
    expect(result.net).toBe('300')
    expect(result.endBalance).toBe('800')
    expect(result.lowest).toEqual({ date: '2026-03-15', balance: '-200' })
    expect(result.warnings).toEqual([
      { accountId: id(1), date: '2026-03-15', balance: '-200', currency: 'USD' },
      { accountId: null, date: '2026-03-15', balance: '-200', currency: 'USD' },
    ])
  })

  it('warns about one account going negative while the total stays positive', () => {
    const accounts = [
      account(1, { initialBalance: '50' }),
      account(2, { type: 'savings', initialBalance: '900' }),
      account(3, { type: 'credit_card', initialBalance: '-100' }),
    ]
    const result = buildForecast(source(accounts, [], [rule(1)]), [], today, 30)
    expect(result.warnings.map((w) => w.accountId)).toEqual([id(1)])
    expect(result.startBalance).toBe('850')
  })

  it('counts a scheduled transfer for each account but not as income or expense', () => {
    const ledger = [
      transaction({
        type: 'transfer',
        categoryId: null,
        amount: '200',
        toAccountId: id(2),
        toAmount: '200',
        date: '2026-03-18',
      }),
    ]
    const accounts = [account(1, { initialBalance: '500' }), account(2)]
    const data = source(accounts, ledger)
    const all = buildForecast(data, ledger, today, 30)
    expect([all.startBalance, all.endBalance, all.income, all.expense]).toEqual([
      '500',
      '500',
      '0',
      '0',
    ])
    expect(buildForecast(data, ledger, today, 30, id(2)).endBalance).toBe('200')
    expect(buildForecast(data, ledger, today, 30, id(1)).endBalance).toBe('300')
  })

  it('applies an overdue occurrence today, once', () => {
    const rules = [rule(1, { startDate: '2026-03-01', nextDate: '2026-03-01' })]
    const accounts = [account(1, { initialBalance: '500' })]
    const result = buildForecast(source(accounts, [], rules), [], today, 30)
    expect(result.events.filter((e) => e.due)).toHaveLength(1)
    expect(result.points[0]).toEqual({ date: today, balance: '400' })
    expect(result.endBalance).toBe('300')
  })

  it('converts at today’s rate and says when a currency has none', () => {
    const accounts = [account(1, { currency: 'KHR', initialBalance: '400000' })]
    const missing = buildForecast(source(accounts, []), [], today, 30)
    expect(missing.missing).toEqual(['KHR'])
    expect(missing.startBalance).toBe('0')
    const rates = [
      {
        id: id(800),
        base: 'USD' as const,
        quote: 'KHR' as const,
        rate: '4000',
        effectiveDate: null,
      },
    ]
    const converted = buildForecast(source(accounts, [], [], { rates }), [], today, 30)
    expect(converted.startBalance).toBe('100')
  })

  it('agrees with the overview and never double counts demo data', () => {
    const state = createDemoState('2026-11-27')
    processRecurring(state, '2026-11-27')
    const demo = toWorkspace(state)
    const result = buildForecast(demo, state.transactions, '2026-11-27', 90)
    expect(result.startBalance).toBe(
      netWorth(demo.accounts, { currency: 'USD', rates: demo.rates }, '2026-11-27').net,
    )
    // Recording what falls due up to the horizon reaches the projected balance.
    processRecurring(state, result.to)
    const later = netWorth(
      toWorkspace(state).accounts,
      { currency: 'USD', rates: demo.rates },
      '2026-11-27',
    )
    expect(later.net).toBe(result.endBalance)
  })
})
