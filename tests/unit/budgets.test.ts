import { describe, expect, it } from 'vitest'
import { budgetProgress, budgetStatus } from '#shared/finance/budgets'
import { account, budget, id, transaction } from './fixtures'

const accounts = [account(1), account(2)]

describe('budget utilisation', () => {
  it('is healthy below 80%, approaching up to 100% and exceeded above', () => {
    expect(budgetStatus('79.99', '100')).toBe('healthy')
    expect(budgetStatus('80', '100')).toBe('approaching')
    expect(budgetStatus('100', '100')).toBe('approaching')
    expect(budgetStatus('100.01', '100')).toBe('exceeded')
  })

  const transactions = [
    transaction({ amount: '60' }),
    transaction({ amount: '30', categoryId: id(11) }),
    transaction({ amount: '500', type: 'income' }),
    transaction({ amount: '500', type: 'transfer', categoryId: null, toAccountId: id(2) }),
    transaction({ amount: '500', date: '2026-02-28' }),
  ]

  it('counts only expenses dated in the month', () => {
    expect(budgetProgress(budget(), transactions, accounts, [])).toMatchObject({
      spent: '90',
      remaining: '10',
      ratio: 0.9,
      status: 'approaching',
    })
  })

  it('limits a category budget to its category', () => {
    const progress = budgetProgress(
      budget({ categoryId: id(11), amount: '20' }),
      transactions,
      accounts,
      [],
    )
    expect(progress).toMatchObject({ spent: '30', remaining: '-10', status: 'exceeded' })
  })
})
