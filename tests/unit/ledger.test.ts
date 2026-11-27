import { describe, expect, it } from 'vitest'
import {
  balanceHistory,
  categoryTotals,
  netWorth,
  periodTotals,
  withBalances,
} from '#shared/finance/ledger'
import { account, id, march, transaction, usd } from './fixtures'

const accounts = [
  account(1, { initialBalance: '100' }),
  account(2, { initialBalance: '0', type: 'savings' }),
  account(3, { initialBalance: '-50', type: 'credit_card' }),
]

describe('income and expenses', () => {
  const transactions = [
    transaction({ type: 'income', amount: '1000' }),
    transaction({ amount: '0.1' }),
    transaction({ amount: '0.2' }),
    transaction({
      type: 'transfer',
      categoryId: null,
      amount: '300',
      toAccountId: id(2),
      toAmount: '300',
    }),
    transaction({ amount: '99', date: '2026-04-01' }),
  ]

  it('adds decimals exactly and ignores other periods', () => {
    const totals = periodTotals(transactions, accounts, march, usd)
    expect(totals).toMatchObject({ income: '1000', expense: '0.3', net: '999.7', count: 3 })
    expect(totals.savingsRate).toBeCloseTo(0.9997)
  })

  it('has no savings rate without income', () => {
    expect(periodTotals([transaction()], accounts, march, usd).savingsRate).toBeNull()
  })

  it('groups spending by category with shares', () => {
    const result = categoryTotals(
      [transaction({ amount: '30' }), transaction({ amount: '10', categoryId: id(11) })],
      accounts,
      march,
      usd,
    )
    expect(result.map((r) => [r.categoryId, r.total, r.share])).toEqual([
      [id(10), '30', 0.75],
      [id(11), '10', 0.25],
    ])
  })
})

describe('balances and transfers', () => {
  const transactions = [
    transaction({ type: 'income', amount: '500', date: '2026-03-02' }),
    transaction({ amount: '40', date: '2026-03-03' }),
    transaction({
      type: 'transfer',
      categoryId: null,
      amount: '200',
      toAccountId: id(2),
      toAmount: '200',
      date: '2026-03-04',
    }),
    transaction({ accountId: id(3), amount: '25', date: '2026-03-05' }),
  ]
  const balances = withBalances(accounts, transactions)

  it('derives each balance from the opening balance and the records', () => {
    expect(balances.map((a) => a.balance)).toEqual(['360', '200', '-75'])
  })

  it('a transfer leaves total wealth unchanged', () => {
    const before = netWorth(withBalances(accounts, transactions.slice(0, 2)), usd).net
    const after = netWorth(withBalances(accounts, transactions.slice(0, 3)), usd).net
    expect(after).toBe(before)
  })

  it('keeps assets and debts apart', () => {
    expect(netWorth(balances, usd)).toMatchObject({ assets: '560', liabilities: '75', net: '485' })
  })

  it('leaves archived accounts out of totals', () => {
    const archived = balances.map((a, i) => (i === 1 ? { ...a, archivedAt: '2026-03-10' } : a))
    expect(netWorth(archived, usd).net).toBe('285')
  })

  it('rebuilds history by undoing later records', () => {
    const history = balanceHistory(
      balances,
      transactions,
      { from: '2026-03-01', to: '2026-03-05' },
      usd,
    )
    expect(history.map((p) => p.balance)).toEqual(['50', '550', '510', '510', '485'])
  })

  it('uses the received amount for transfers between currencies', () => {
    const multi = [account(1, { initialBalance: '100' }), account(4, { currency: 'KHR' })]
    const result = withBalances(multi, [
      transaction({
        type: 'transfer',
        categoryId: null,
        amount: '10',
        toAccountId: id(4),
        toAmount: '41000',
      }),
    ])
    expect(result.map((a) => a.balance)).toEqual(['90', '41000'])
  })
})
