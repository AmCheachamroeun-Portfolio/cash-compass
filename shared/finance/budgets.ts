import type {
  Account,
  Budget,
  CurrencyCode,
  ExchangeRate,
  Money,
  Transaction,
} from '../types/domain'
import { BUDGET_WARNING_RATIO } from './constants'
import { Tally } from './currency'
import { monthRange, inRange } from './dates'
import { compareMoney, ratio, subtractMoney } from './money'

export type BudgetStatus = 'healthy' | 'approaching' | 'exceeded'

export const BUDGET_STATUS_LABELS: Record<BudgetStatus, string> = {
  healthy: 'On track',
  approaching: 'Near limit',
  exceeded: 'Over budget',
}

export interface BudgetProgress {
  budget: Budget
  spent: Money
  /** Negative once the budget is exceeded. */
  remaining: Money
  ratio: number
  status: BudgetStatus
  missing: CurrencyCode[]
}

export function budgetStatus(spent: Money, limit: Money): BudgetStatus {
  if (compareMoney(spent, limit) > 0) return 'exceeded'
  return (ratio(spent, limit) ?? 0) >= BUDGET_WARNING_RATIO ? 'approaching' : 'healthy'
}

/** Spending is the expense transactions dated inside the budget's month. */
export function budgetProgress(
  budget: Budget,
  transactions: Transaction[],
  accounts: Account[],
  rates: ExchangeRate[],
): BudgetProgress {
  const range = monthRange(budget.month)
  const currencies = new Map(accounts.map((a) => [a.id, a.currency]))
  const tally = new Tally(budget.currency, rates)
  for (const transaction of transactions) {
    if (transaction.type !== 'expense' || !inRange(transaction.date, range)) continue
    if (budget.categoryId && transaction.categoryId !== budget.categoryId) continue
    const source = currencies.get(transaction.accountId)
    if (source) tally.add(transaction.amount, source)
  }
  return {
    budget,
    spent: tally.value,
    remaining: subtractMoney(budget.amount, tally.value),
    ratio: ratio(tally.value, budget.amount) ?? 0,
    status: budgetStatus(tally.value, budget.amount),
    missing: tally.missing,
  }
}
