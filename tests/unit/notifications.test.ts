import { describe, expect, it } from 'vitest'
import { NOTIFICATION_KEY_PATTERN } from '#shared/finance/constants'
import { withBalances } from '#shared/finance/ledger'
import { buildNotifications } from '#shared/finance/notifications'
import { notificationReadSchema } from '#shared/schemas'
import type { RecurringRule, Transaction, Workspace } from '#shared/types/domain'
import { account, budget, category, goal, id, transaction } from './fixtures'

const today = '2026-03-10'

const rule = (n: number, patch: Partial<RecurringRule> = {}): RecurringRule => ({
  id: id(700 + n),
  name: `Rule ${n}`,
  type: 'expense',
  amount: '20',
  accountId: id(1),
  categoryId: id(10),
  frequency: 'monthly',
  interval: 1,
  startDate: '2026-03-12',
  endDate: null,
  nextDate: '2026-03-12',
  status: 'active',
  isSubscription: false,
  notes: '',
  ...patch,
})

function workspace(patch: Partial<Workspace> = {}, ledger: Transaction[] = []): Workspace {
  const accounts = patch.accounts ?? [account(1, { initialBalance: '1000' })]
  return {
    categories: [category(10, { name: 'Food' })],
    budgets: [],
    goals: [],
    contributions: [],
    recurring: [],
    rates: [],
    preferences: {
      currency: 'USD',
      theme: 'system',
      dateFormat: 'medium',
      defaultMonthlyBudget: null,
    },
    notifications: { read: [], muted: [] },
    ...patch,
    accounts: withBalances(accounts, ledger),
  } as Workspace
}

const types = (data: Workspace, ledger: Transaction[] = [], day = today) =>
  buildNotifications(data, ledger, day).map((notice) => notice.type)

describe('upcoming payments', () => {
  it('announces payments within 3 days and renewals within 7', () => {
    const recurring = [
      rule(1, { nextDate: '2026-03-13' }),
      rule(2, { nextDate: '2026-03-14' }),
      rule(3, { nextDate: '2026-03-17', isSubscription: true }),
      rule(4, { nextDate: '2026-03-18', isSubscription: true }),
      rule(5, { type: 'income' }),
      rule(6, { status: 'paused' }),
    ]
    const notices = buildNotifications(workspace({ recurring }), [], today)
    expect(notices.map((n) => [n.type, n.name])).toEqual([
      ['payment', 'Rule 1'],
      ['subscription', 'Rule 3'],
    ])
  })

  it('stays quiet once the occurrence is recorded', () => {
    const ledger = [
      transaction({
        recurringId: id(701),
        occurrenceDate: '2026-03-12',
        date: '2026-03-12',
      }),
    ]
    expect(types(workspace({ recurring: [rule(1)] }, ledger), ledger)).toEqual([])
  })

  it('keeps one key per occurrence from day to day, so read stays read', () => {
    const data = workspace({ recurring: [rule(1)] })
    const keys = ['2026-03-09', '2026-03-10', '2026-03-12'].map(
      (day) => buildNotifications(data, [], day)[0]!.key,
    )
    expect(new Set(keys).size).toBe(1)
  })
})

describe('budgets', () => {
  const spent = (amount: string) => [transaction({ amount, date: '2026-03-05' })]
  const notices = (amount: string) => {
    const ledger = spent(amount)
    return buildNotifications(workspace({ budgets: [budget()] }, ledger), ledger, today)
  }

  it('warns from 80% and treats going over as a new event', () => {
    expect(notices('79')).toEqual([])
    const [near] = notices('80')
    const [over] = notices('100.01')
    expect([near!.type, near!.amount]).toEqual(['budgetApproaching', '20'])
    expect([over!.type, over!.amount, over!.tone]).toEqual(['budgetExceeded', '0.01', 'warning'])
    expect(near!.key).not.toBe(over!.key)
  })

  it('ignores budgets for other months', () => {
    const ledger = spent('500')
    const data = workspace({ budgets: [budget({ month: '2026-02' })] }, ledger)
    expect(types(data, ledger)).toEqual([])
  })
})

describe('savings goals', () => {
  it('reports a goal reached recently, dated the day it was reached', () => {
    const data = workspace({
      goals: [goal({ targetAmount: '150' })],
      contributions: [
        {
          id: id(900),
          goalId: id(600),
          kind: 'contribution',
          amount: '50',
          date: '2026-03-03',
          note: '',
        },
      ],
    })
    const [notice] = buildNotifications(data, [], today)
    expect([notice!.type, notice!.date]).toEqual(['goalCompleted', '2026-03-03'])
    expect(buildNotifications(data, [], '2026-05-01')).toEqual([])
  })

  it('reminds before a deadline and says when it has passed', () => {
    const data = workspace({ goals: [goal({ targetDate: '2026-03-20' })] })
    expect(types(data, [], '2026-03-05')).toEqual([])
    expect(types(data, [], '2026-03-06')).toEqual(['goalDeadline'])
    expect(types(data, [], '2026-03-20')).toEqual(['goalDeadline'])
    expect(types(data, [], '2026-03-21')).toEqual(['goalOverdue'])
  })
})

describe('cash flow warnings', () => {
  const recurring = [rule(1, { amount: '5000', nextDate: '2026-03-25' })]

  it('keeps one notice a month for each balance', () => {
    const data = workspace({ recurring })
    const notices = buildNotifications(data, [], today)
    expect(notices.map((n) => n.type)).toEqual(['negativeAccount', 'negativeTotal'])
    expect(buildNotifications(data, [], '2026-03-11').map((n) => n.key)).toEqual(
      notices.map((n) => n.key),
    )
  })

  it('leaves out muted categories', () => {
    const data = workspace({
      recurring,
      goals: [goal({ targetDate: '2026-03-15' })],
      notifications: { read: [], muted: ['cashFlow'] },
    })
    expect(types(data)).toEqual(['goalDeadline'])
  })
})

describe('notification keys', () => {
  it('are accepted by the same rule the server and database apply', () => {
    const ledger = [transaction({ amount: '900', date: '2026-03-05' })]
    const data = workspace(
      {
        budgets: [budget()],
        goals: [goal({ targetDate: '2026-03-15' })],
        recurring: [rule(1), rule(2, { amount: '5000', nextDate: '2026-03-20' })],
      },
      ledger,
    )
    const keys = buildNotifications(data, ledger, today).map((n) => n.key)
    expect(keys.length).toBeGreaterThan(3)
    expect(new Set(keys).size).toBe(keys.length)
    for (const key of keys) expect(key).toMatch(NOTIFICATION_KEY_PATTERN)
    expect(notificationReadSchema.safeParse({ keys, read: true }).success).toBe(true)
  })
})
