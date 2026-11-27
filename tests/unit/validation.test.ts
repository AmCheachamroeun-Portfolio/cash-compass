import { describe, expect, it } from 'vitest'
import { checkTransaction } from '#shared/finance/rules'
import {
  accountSchema,
  deleteAccountSchema,
  goalSchema,
  rateSchema,
  recurringSchema,
  registerSchema,
  transactionQuerySchema,
  transactionSchema,
} from '#shared/schemas'
import { account, category, id } from './fixtures'

const expense = {
  type: 'expense',
  accountId: id(1),
  categoryId: id(10),
  amount: '12.50',
  date: '2026-03-01',
  description: ' Lunch ',
}
const errors = (result: { error?: { issues: { path: PropertyKey[] }[] } }) =>
  result.error?.issues.map((i) => i.path.join('.')) ?? []

describe('input validation', () => {
  it('cleans a valid transaction', () => {
    const parsed = transactionSchema.parse({ ...expense, amount: '1,200.50' })
    expect(parsed).toMatchObject({
      amount: '1200.50',
      description: 'Lunch',
      notes: '',
      toAccountId: null,
    })
  })

  it.each(['0', '-5', 'abc', '1e5', '', '1.23456'])('rejects the amount "%s"', (amount) => {
    expect(errors(transactionSchema.safeParse({ ...expense, amount }))).toContain('amount')
  })

  it('rejects impossible dates', () => {
    expect(errors(transactionSchema.safeParse({ ...expense, date: '2026-02-30' }))).toContain(
      'date',
    )
  })

  it('requires two different accounts and no category for a transfer', () => {
    const transfer = { ...expense, type: 'transfer', toAccountId: id(1) }
    expect(errors(transactionSchema.safeParse(transfer))).toEqual(
      expect.arrayContaining(['toAccountId', 'categoryId']),
    )
  })

  it('ignores identity fields sent by a client', () => {
    expect(transactionSchema.parse({ ...expense, userId: 'someone-else' })).not.toHaveProperty(
      'userId',
    )
  })

  it('treats empty optional fields as not set', () => {
    const parsed = goalSchema.parse({
      name: 'Trip',
      targetAmount: '10',
      initialAmount: '0',
      currency: 'USD',
      targetDate: '',
      icon: 'target',
      color: 'pine',
    })
    expect(parsed.targetDate).toBeNull()
  })

  it('rejects unsupported currencies and same-currency rates', () => {
    expect(
      accountSchema.safeParse({
        name: 'A',
        type: 'bank',
        currency: 'XYZ',
        initialBalance: '0',
        icon: 'landmark',
      }).success,
    ).toBe(false)
    expect(rateSchema.safeParse({ base: 'USD', quote: 'USD', rate: '1' }).success).toBe(false)
    expect(rateSchema.safeParse({ base: 'USD', quote: 'KHR', rate: '0' }).success).toBe(false)
  })

  it('rejects an end date before the start date', () => {
    const result = recurringSchema.safeParse({
      name: 'Rent',
      type: 'expense',
      amount: '1',
      accountId: id(1),
      categoryId: id(10),
      frequency: 'monthly',
      startDate: '2026-03-01',
      endDate: '2026-02-01',
    })
    expect(errors(result)).toContain('endDate')
  })

  it('bounds list queries', () => {
    expect(transactionQuerySchema.safeParse({ pageSize: '1000' }).success).toBe(false)
    expect(transactionQuerySchema.parse({ page: '2' })).toMatchObject({
      page: 2,
      pageSize: 25,
      sort: 'date',
    })
  })

  it('requires a reasonably strong password and an explicit deletion confirmation', () => {
    const base = { displayName: 'A', email: 'a@example.com' }
    expect(registerSchema.safeParse({ ...base, password: 'short1' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...base, password: 'longenough' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...base, password: 'longenough1' }).success).toBe(true)
    expect(deleteAccountSchema.safeParse({ confirmation: 'delete', password: 'x' }).success).toBe(
      false,
    )
  })
})

describe('cross-record rules', () => {
  const accounts = [
    account(1),
    account(2, { currency: 'KHR' }),
    account(3, { archivedAt: '2026-01-01' }),
  ]
  const categories = [category(10), category(11, { kind: 'income' })]
  const check = (patch: object, kept: string[] = []) =>
    checkTransaction(transactionSchema.parse({ ...expense, ...patch }), accounts, categories, kept)

  it('rejects records that point at things the person does not own', () => {
    expect(() => check({ accountId: id(99) })).toThrow(/could not be found/)
    expect(() => check({ categoryId: id(99) })).toThrow(/could not be found/)
  })

  it('matches category kind to transaction type', () => {
    expect(() => check({ categoryId: id(11) })).toThrow(/expense category/)
  })

  it('blocks new activity on archived accounts but allows editing old entries', () => {
    expect(() => check({ accountId: id(3) })).toThrow(/archived/)
    expect(() => check({ accountId: id(3) }, [id(3)])).not.toThrow()
  })

  it('needs the received amount across currencies, in that currency precision', () => {
    const transfer = { type: 'transfer', categoryId: null, toAccountId: id(2) }
    expect(() => check(transfer)).toThrow(/received/)
    expect(() => check({ ...transfer, toAmount: '100.5' })).toThrow(/cannot have decimals/)
    expect(check({ ...transfer, toAmount: '51250' }).toAmount).toBe('51250')
  })
})
