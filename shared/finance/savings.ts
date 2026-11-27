import Big from 'big.js'
import { differenceInCalendarMonths } from 'date-fns'
import type { Contribution, DateRange, ISODate, Money, SavingsGoal } from '../types/domain'
import { Tally } from './currency'
import { inRange, parseDate } from './dates'
import { DomainError } from './errors'
import type { Reporting } from './ledger'
import { ratio, roundMoney, sumMoney, toMoney } from './money'

export const signedContribution = (item: Pick<Contribution, 'kind' | 'amount'>): Money =>
  item.kind === 'contribution' ? item.amount : toMoney(new Big(item.amount).times(-1))

export function savedAmount(goal: SavingsGoal, contributions: Contribution[]): Money {
  return sumMoney([
    goal.initialAmount,
    ...contributions.filter((c) => c.goalId === goal.id).map(signedContribution),
  ])
}

export interface GoalProgress {
  goal: SavingsGoal
  saved: Money
  remaining: Money
  ratio: number
  completed: boolean
  /** Amount per month needed to arrive by the target date. */
  monthlyNeeded: Money | null
  overdue: boolean
}

export function goalProgress(
  goal: SavingsGoal,
  contributions: Contribution[],
  today: ISODate,
): GoalProgress {
  const saved = savedAmount(goal, contributions)
  const gap = new Big(goal.targetAmount).minus(saved)
  const remaining = gap.gt(0) ? toMoney(gap) : '0'
  const completed = gap.lte(0)
  const overdue = !completed && goal.targetDate !== null && goal.targetDate < today
  let monthlyNeeded: Money | null = null
  if (!completed && goal.targetDate && !overdue) {
    const months = Math.max(
      1,
      differenceInCalendarMonths(parseDate(goal.targetDate), parseDate(today)),
    )
    monthlyNeeded = roundMoney(gap.div(months), goal.currency)
  }
  return {
    goal,
    saved,
    remaining,
    ratio: ratio(saved, goal.targetAmount) ?? 0,
    completed,
    monthlyNeeded,
    overdue,
  }
}

export function assertWithdrawalAllowed(saved: Money, amount: Money): void {
  if (new Big(amount).gt(saved)) {
    throw new DomainError('A withdrawal cannot be larger than the amount saved in this goal.')
  }
}

/**
 * Money set aside during a period. Allocations are labels on money you already hold:
 * they never change account balances, income or expenses.
 */
export function netAllocated(
  goals: SavingsGoal[],
  contributions: Contribution[],
  range: DateRange,
  { currency, rates }: Reporting,
) {
  const tally = new Tally(currency, rates)
  const goalCurrency = new Map(goals.map((g) => [g.id, g.currency]))
  for (const item of contributions) {
    const source = goalCurrency.get(item.goalId)
    if (source && inRange(item.date, range)) {
      tally.add(signedContribution(item), source, item.date)
    }
  }
  return { total: tally.value, missing: tally.missing }
}
