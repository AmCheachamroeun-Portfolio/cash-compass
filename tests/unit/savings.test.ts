import { describe, expect, it } from 'vitest'
import {
  assertWithdrawalAllowed,
  goalProgress,
  netAllocated,
  savedAmount,
} from '#shared/finance/savings'
import { goal, id, march, usd } from './fixtures'

const entry = (kind: 'contribution' | 'withdrawal', amount: string, date = '2026-03-10') => ({
  id: id(Math.floor(Math.random() * 1e9)),
  goalId: goal().id,
  kind,
  amount,
  date,
  note: '',
})
const entries = [
  entry('contribution', '300'),
  entry('withdrawal', '50'),
  entry('contribution', '20', '2026-01-05'),
]

describe('savings goals', () => {
  it('adds contributions and subtracts withdrawals from the opening amount', () => {
    expect(savedAmount(goal(), entries)).toBe('370')
  })

  it('reports what remains and the monthly pace', () => {
    expect(goalProgress(goal(), entries, '2026-03-15')).toMatchObject({
      saved: '370',
      remaining: '630',
      ratio: 0.37,
      completed: false,
      monthlyNeeded: '70',
    })
  })

  it('is complete once the target is reached', () => {
    const progress = goalProgress(goal({ targetAmount: '370' }), entries, '2026-03-15')
    expect(progress).toMatchObject({ completed: true, remaining: '0', monthlyNeeded: null })
  })

  it('flags a missed target date', () => {
    expect(goalProgress(goal({ targetDate: '2026-02-01' }), entries, '2026-03-15').overdue).toBe(
      true,
    )
  })

  it('refuses to withdraw more than is saved', () => {
    expect(() => assertWithdrawalAllowed('100', '100.01')).toThrow(/larger than/)
    expect(() => assertWithdrawalAllowed('100', '100')).not.toThrow()
  })

  it('reports net money set aside in a period', () => {
    expect(netAllocated([goal()], entries, march, usd).total).toBe('250')
  })
})
