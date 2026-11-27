import type { Account, Budget, Category, SavingsGoal, Transaction } from '#shared/types/domain'

export const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

export const account = (n: number, patch: Partial<Account> = {}): Account => ({
  id: id(n),
  name: `Account ${n}`,
  type: 'bank',
  currency: 'USD',
  initialBalance: '0',
  icon: 'landmark',
  color: 'pine',
  archivedAt: null,
  ...patch,
})

export const category = (n: number, patch: Partial<Category> = {}): Category => ({
  id: id(n),
  name: `Category ${n}`,
  kind: 'expense',
  icon: 'shapes',
  color: 'stone',
  isDefault: false,
  archivedAt: null,
  ...patch,
})

let sequence = 1000
export const transaction = (patch: Partial<Transaction> = {}): Transaction => ({
  id: id(++sequence),
  type: 'expense',
  accountId: id(1),
  categoryId: id(10),
  amount: '10',
  date: '2026-03-15',
  description: 'Something',
  notes: '',
  toAccountId: null,
  toAmount: null,
  receiptPath: null,
  recurringId: null,
  occurrenceDate: null,
  createdAt: '2026-03-15T10:00:00.000Z',
  ...patch,
})

export const budget = (patch: Partial<Budget> = {}): Budget => ({
  id: id(500),
  month: '2026-03',
  categoryId: null,
  amount: '100',
  currency: 'USD',
  ...patch,
})

export const goal = (patch: Partial<SavingsGoal> = {}): SavingsGoal => ({
  id: id(600),
  name: 'Goal',
  targetAmount: '1000',
  initialAmount: '100',
  currency: 'USD',
  targetDate: '2026-12-31',
  icon: 'target',
  color: 'pine',
  createdAt: '2026-01-01T00:00:00.000Z',
  ...patch,
})

export const march = { from: '2026-03-01', to: '2026-03-31' }
export const usd = { currency: 'USD' as const, rates: [] }
