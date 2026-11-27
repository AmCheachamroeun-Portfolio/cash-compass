import Big from 'big.js'
import { DEFAULT_CATEGORIES } from '../finance/constants'
import { monthOf, shiftDays, shiftMonth } from '../finance/dates'
import { scheduleNextDate } from '../finance/recurring'
import type {
  Account,
  Category,
  ColorKey,
  ISODate,
  RecurringRule,
  SavingsGoal,
  Transaction,
} from '../types/domain'
import type { DemoState } from './engine'

const HISTORY_MONTHS = 14

/** Stable, readable UUIDs so demo links keep working after a reset. */
const uuid = (group: number, n: number) =>
  `${String(group).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`

/** Small deterministic generator (mulberry32). */
function random(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Entirely fictional data, generated relative to today. */
export function createDemoState(today: ISODate): DemoState {
  const next = random(7)
  const between = (min: number, max: number, decimals = 2) =>
    (min + next() * (max - min)).toFixed(decimals)
  const pick = <T>(items: T[]): T => items[Math.floor(next() * items.length)]!

  const account = (
    n: number,
    name: string,
    type: Account['type'],
    initialBalance: string,
    icon: string,
    color: ColorKey,
    currency: Account['currency'] = 'USD',
  ): Account => ({
    id: uuid(1, n),
    name,
    type,
    currency,
    initialBalance,
    icon,
    color,
    archivedAt: null,
  })
  const accounts = [
    account(1, 'Everyday Account', 'bank', '1450.00', 'landmark', 'pine'),
    account(2, 'Rainy Day Savings', 'savings', '3100.00', 'piggy-bank', 'sea'),
    account(3, 'Travel Card', 'credit_card', '-240.00', 'credit-card', 'slate'),
    account(4, 'Cash', 'cash', '65.00', 'banknote', 'sand'),
    account(5, 'Riel Wallet', 'wallet', '320000', 'smartphone', 'ocean', 'KHR'),
  ]
  const [BANK, SAVINGS, CARD, CASH, WALLET] = accounts.map((a) => a.id) as [
    string,
    string,
    string,
    string,
    string,
  ]

  const categories: Category[] = DEFAULT_CATEGORIES.map((c, index) => ({
    ...c,
    id: uuid(2, index + 1),
    isDefault: true,
    archivedAt: null,
  }))
  const category = (name: string) => categories.find((c) => c.name === name)!.id

  const startMonth = shiftMonth(monthOf(today), -(HISTORY_MONTHS - 1))
  const day = (month: string, n: number) => `${month}-${String(n).padStart(2, '0')}`

  const transactions: Transaction[] = []
  const add = (
    entry: Pick<Transaction, 'type' | 'accountId' | 'amount' | 'date' | 'description'> &
      Partial<Transaction>,
  ) => {
    if (entry.date > today) return
    const n = transactions.length + 1
    transactions.push({
      id: uuid(3, n),
      categoryId: null,
      notes: '',
      toAccountId: null,
      toAmount: null,
      receiptPath: null,
      recurringId: null,
      occurrenceDate: null,
      createdAt: `${entry.date}T08:00:${String(n % 60).padStart(2, '0')}.000Z`,
      ...entry,
    })
  }
  const spend = (date: ISODate, accountId: string, name: string, amount: string, note: string) =>
    add({ type: 'expense', date, accountId, categoryId: category(name), amount, description: note })
  const move = (
    date: ISODate,
    from: string,
    to: string,
    amount: string,
    text: string,
    toAmount = amount,
  ) =>
    add({
      type: 'transfer',
      date,
      accountId: from,
      toAccountId: to,
      amount,
      toAmount,
      description: text,
    })

  const rule = (
    n: number,
    name: string,
    amount: string,
    accountId: string,
    categoryName: string,
    dayOfMonth: number,
    extra: Partial<RecurringRule> = {},
  ): RecurringRule => ({
    id: uuid(4, n),
    name,
    type: 'expense',
    amount,
    accountId,
    categoryId: category(categoryName),
    frequency: 'monthly',
    interval: 1,
    startDate: day(startMonth, dayOfMonth),
    endDate: null,
    nextDate: null,
    status: 'active',
    isSubscription: false,
    notes: '',
    ...extra,
  })
  const recurring: RecurringRule[] = [
    rule(1, 'Monthly salary', '2680.00', BANK, 'Salary', 1, { type: 'income' }),
    rule(2, 'Apartment rent', '780.00', BANK, 'Housing', 2),
    rule(3, 'Home internet', '28.00', BANK, 'Utilities', 12),
    rule(4, 'Film streaming', '12.99', CARD, 'Subscriptions', 4, { isSubscription: true }),
    rule(5, 'Music plan', '9.99', CARD, 'Subscriptions', 18, { isSubscription: true }),
    rule(6, 'Cloud storage', '29.90', CARD, 'Subscriptions', 21, {
      isSubscription: true,
      frequency: 'yearly',
    }),
    rule(7, 'Gym membership', '35.00', CARD, 'Healthcare', 6, { isSubscription: true }),
    rule(8, 'Language course app', '7.50', CARD, 'Education', 15, {
      isSubscription: true,
      status: 'paused',
    }),
  ]

  for (const item of recurring.filter((r) => r.status === 'active')) {
    let date: ISODate | null = item.startDate
    while (date && date <= today) {
      add({
        type: item.type,
        accountId: item.accountId,
        categoryId: item.categoryId,
        amount: item.amount,
        date,
        description: item.name,
        recurringId: item.id,
        occurrenceDate: date,
      })
      date = scheduleNextDate(item, date)
    }
    item.nextDate = date
  }
  const paused = recurring.find((r) => r.status === 'paused')!
  paused.nextDate = scheduleNextDate(paused, shiftDays(today, -1))

  let cardStatement = new Big(240)
  for (let index = 0; index < HISTORY_MONTHS; index++) {
    const month = shiftMonth(startMonth, index)
    const current = month === monthOf(today)
    const cardStart = transactions.length

    move(day(month, 2), BANK, CASH, '60.00', 'Cash withdrawal')
    move(day(month, 9), BANK, WALLET, '30.00', 'Wallet top-up', '123000')
    move(day(month, 3), BANK, SAVINGS, index % 4 === 3 ? '650.00' : '850.00', 'Monthly saving')
    if (cardStatement.gt(0)) {
      move(day(month, 5), BANK, CARD, cardStatement.toFixed(2), 'Card payment')
    }

    spend(day(month, 8), BANK, 'Utilities', between(38, 66), 'Electricity bill')
    spend(day(month, 8), BANK, 'Utilities', between(6, 11), 'Water bill')

    for (let d = 1; d <= 28; d++) {
      if (d % 7 === 1) {
        spend(
          day(month, d),
          pick([BANK, CARD]),
          'Food and dining',
          between(32, 58),
          pick(['Weekly groceries', 'Fresh market', 'Supermarket run']),
        )
      }
      if (next() < 0.34) {
        if (next() < 0.45) {
          spend(
            day(month, d),
            WALLET,
            'Food and dining',
            `${between(7, 24, 0)}000`,
            pick(['Noodle shop', 'Coffee', 'Lunch near office']),
          )
        } else {
          spend(
            day(month, d),
            pick([CARD, CASH]),
            'Food and dining',
            between(4.5, 19),
            pick(['Dinner out', 'Bakery', 'Corner café', 'Takeaway']),
          )
        }
      }
      if (next() < 0.22) {
        if (next() < 0.5) spend(day(month, d), CASH, 'Transportation', between(1.5, 5.5), 'Ride')
        else spend(day(month, d), WALLET, 'Transportation', `${between(5, 18, 0)}000`, 'Ride')
      }
    }

    spend(day(month, 7), CARD, 'Transportation', between(14, 26), 'Fuel')
    spend(
      day(month, 11 + (index % 9)),
      CARD,
      'Shopping',
      between(28, 135),
      pick(['Clothing', 'Home goods', 'Desk accessories']),
    )
    spend(
      day(month, 20 + (index % 6)),
      CARD,
      'Entertainment',
      between(12, 44),
      pick(['Cinema night', 'Board game café', 'Concert ticket']),
    )
    if (index % 3 === 1) spend(day(month, 16), BANK, 'Healthcare', between(25, 80), 'Clinic visit')
    if (index % 5 === 2)
      spend(day(month, 19), CARD, 'Education', between(18, 48), 'Technical books')
    if (index === HISTORY_MONTHS - 4) {
      spend(day(month, 13), CARD, 'Travel', '286.40', 'Flights for long weekend')
      spend(day(month, 14), CARD, 'Travel', '154.00', 'Guesthouse booking')
    }
    if (current) {
      spend(day(month, 3), CARD, 'Shopping', '124.50', 'Running shoes')
      spend(day(month, 6), CARD, 'Entertainment', '72.00', 'Festival passes')
    }
    if (index % 2 === 0 || current) {
      add({
        type: 'income',
        date: day(month, 10 + (index % 7)),
        accountId: BANK,
        categoryId: category('Freelance income'),
        amount: between(260, 720, 0) + '.00',
        description: pick(['Landing page project', 'API integration work', 'Code review retainer']),
      })
    }

    cardStatement = transactions
      .slice(cardStart)
      .concat(transactions.filter((t) => t.recurringId && monthOf(t.date) === month))
      .filter((t, i, all) => t.accountId === CARD && t.type === 'expense' && all.indexOf(t) === i)
      .reduce((sum, t) => sum.plus(t.amount), new Big(0))
  }

  const goal = (
    n: number,
    name: string,
    targetAmount: string,
    initialAmount: string,
    monthsAway: number | null,
    icon: string,
    color: ColorKey,
  ): SavingsGoal => ({
    id: uuid(5, n),
    name,
    targetAmount,
    initialAmount,
    currency: 'USD',
    targetDate: monthsAway === null ? null : day(shiftMonth(monthOf(today), monthsAway), 28),
    icon,
    color,
    createdAt: `${day(startMonth, 1)}T08:00:00.000Z`,
  })
  const goals = [
    goal(1, 'Emergency fund', '9000.00', '3200.00', 14, 'shield', 'pine'),
    goal(2, 'Japan in spring', '2400.00', '300.00', 5, 'plane', 'rose'),
    goal(3, 'New laptop', '1800.00', '250.00', 3, 'laptop', 'slate'),
    goal(4, 'Camera lens', '450.00', '170.00', null, 'camera', 'sand'),
  ]
  const contributions: DemoState['contributions'] = []
  const plan = [
    { goal: goals[0]!, amount: '260.00', months: 10 },
    { goal: goals[1]!, amount: '175.00', months: 8 },
    { goal: goals[2]!, amount: '190.00', months: 6 },
    { goal: goals[3]!, amount: '70.00', months: 4 },
  ]
  for (const { goal: target, amount, months } of plan) {
    for (let back = months - 1; back >= 0; back--) {
      const date = day(shiftMonth(monthOf(today), -back), 3)
      if (date > today) continue
      contributions.push({
        id: uuid(6, contributions.length + 1),
        goalId: target.id,
        kind: 'contribution',
        amount,
        date,
        note: '',
      })
    }
  }
  contributions.push({
    id: uuid(6, contributions.length + 1),
    goalId: goals[1]!.id,
    kind: 'withdrawal',
    amount: '120.00',
    date: day(shiftMonth(monthOf(today), -2), 17),
    note: 'Passport renewal',
  })

  const limits: [string | null, string][] = [
    [null, '2100.00'],
    ['Food and dining', '520.00'],
    ['Transportation', '110.00'],
    ['Shopping', '150.00'],
    ['Entertainment', '90.00'],
    ['Utilities', '120.00'],
    ['Subscriptions', '40.00'],
  ]
  const budgets: DemoState['budgets'] = []
  for (let back = 5; back >= 0; back--) {
    for (const [name, amount] of limits) {
      budgets.push({
        id: uuid(7, budgets.length + 1),
        month: shiftMonth(monthOf(today), -back),
        categoryId: name && category(name),
        amount,
        currency: 'USD',
      })
    }
  }

  return {
    version: 1,
    profile: {
      id: uuid(9, 1),
      displayName: 'Alex Rivera',
      email: 'alex@example.com',
      onboardedAt: `${day(startMonth, 1)}T08:00:00.000Z`,
    },
    preferences: {
      currency: 'USD',
      theme: 'system',
      dateFormat: 'medium',
      defaultMonthlyBudget: '2100.00',
    },
    accounts,
    categories,
    transactions,
    budgets,
    goals,
    contributions,
    recurring,
    notifications: { read: [], muted: [] },
    // An opening rate and two later changes, so history and today differ visibly.
    rates: (
      [
        [null, '4050'],
        [day(shiftMonth(monthOf(today), -7), 1), '4080'],
        [day(shiftMonth(monthOf(today), -2), 1), '4100'],
      ] as const
    ).map(([effectiveDate, rate], n) => ({
      id: uuid(8, n + 1),
      base: 'USD' as const,
      quote: 'KHR' as const,
      rate,
      effectiveDate,
    })),
  }
}
