import Big from 'big.js'
import type {
  AccountWithBalance,
  CurrencyCode,
  DateRange,
  ISODate,
  Money,
  SavingsGoal,
  Transaction,
  Workspace,
} from '../types/domain'
import { budgetProgress, budgetStatus, type BudgetStatus } from './budgets'
import { Tally, convert, mergeMissing } from './currency'
import { inRange, monthOf, monthsInRange, previousRange, shiftDays } from './dates'
import {
  balancesOn,
  categoryTotals,
  effectOn,
  isCountedOn,
  netWorth,
  periodTotals,
  type CategoryTotal,
  type NetWorth,
  type PeriodTotals,
} from './ledger'
import { ratio, roundMoney, subtractMoney, sumMoney, toMoney } from './money'
import { sortTransactions } from './query'
import { savedAmount, signedContribution } from './savings'

/** Everything in one account over the period, in the account's own currency. */
export interface AccountSummary {
  account: AccountWithBalance
  opening: Money
  income: Money
  expense: Money
  transfersIn: Money
  transfersOut: Money
  closing: Money
  /** Closing balance in the reporting currency; `null` without a rate. */
  closingConverted: Money | null
}

export interface CategoryComparison extends CategoryTotal {
  previous: Money
  /** Change against the previous period; `null` when there was nothing before. */
  change: number | null
}

/** One budget line summed over the months of the period that have it. */
export interface BudgetSummary {
  categoryId: string | null
  currency: CurrencyCode
  months: number
  limit: Money
  spent: Money
  remaining: Money
  ratio: number
  status: BudgetStatus
}

export interface GoalSummary {
  goal: SavingsGoal
  start: Money
  /** Contributions less withdrawals during the period. */
  added: Money
  end: Money
  ratio: number
}

export interface Report {
  range: DateRange
  /** The last day with figures: the end of the period, or today if it is still running. */
  through: ISODate
  previous: DateRange
  generatedOn: ISODate
  currency: CurrencyCode
  /** At the end of the day before the period. */
  opening: NetWorth
  /** At the end of `through`. */
  closing: NetWorth
  balanceChange: Money
  /** Balance change that is not income or expense: rates, transfers and archiving. */
  otherChange: Money
  totals: PeriodTotals
  previousTotals: PeriodTotals
  accounts: AccountSummary[]
  expenseCategories: CategoryComparison[]
  incomeCategories: CategoryComparison[]
  budgets: BudgetSummary[]
  budgetMonths: string[]
  goals: GoalSummary[]
  counts: { income: number; expense: number; transfer: number }
  largest: Transaction[]
  /** Oldest first. */
  transactions: Transaction[]
  missing: CurrencyCode[]
}

/** The earliest date of transactions a report over `range` needs. */
export function reportLedgerStart(range: DateRange, today: ISODate): ISODate {
  return [previousRange(range, today).from, `${monthOf(range.from)}-01`, range.from].sort()[0]!
}

/**
 * A statement for a period, calculated only from recorded data.
 * `ledger` must hold everything dated on or after {@link reportLedgerStart}.
 */
export function buildReport(
  workspace: Workspace,
  ledger: Transaction[],
  range: DateRange,
  today: ISODate,
): Report {
  const { accounts, preferences, rates } = workspace
  const reporting = { currency: preferences.currency, rates }
  const through = range.to < today ? range.to : today
  const period = { from: range.from, to: through }
  const previous = previousRange(range, today)
  const dayBefore = shiftDays(range.from, -1)

  const openingAccounts = balancesOn(accounts, ledger, dayBefore)
  const closingAccounts = balancesOn(accounts, ledger, through)
  const opening = netWorth(openingAccounts, reporting, dayBefore)
  const closing = netWorth(closingAccounts, reporting, through)

  const totals = periodTotals(ledger, accounts, period, reporting)
  const previousTotals = periodTotals(ledger, accounts, previous, reporting)
  const balanceChange = subtractMoney(closing.net, opening.net)

  const inPeriod = sortTransactions(
    ledger.filter((t) => inRange(t.date, period)),
    'date',
    'asc',
  )

  const accountSummaries: AccountSummary[] = []
  accounts.forEach((account, index) => {
    const own = inPeriod.filter((t) => t.accountId === account.id || t.toAccountId === account.id)
    if (!isCountedOn(account, through) && !own.length) return
    const sum = (filter: (t: Transaction) => boolean) =>
      toMoney(
        own
          .filter(filter)
          .reduce((total, t) => total.plus(effectOn(t, account.id).abs()), new Big(0)),
      )
    const closingBalance = closingAccounts[index]!.balance
    const converted = convert(closingBalance, account.currency, reporting.currency, rates, through)
    accountSummaries.push({
      account,
      opening: openingAccounts[index]!.balance,
      income: sum((t) => t.type === 'income'),
      expense: sum((t) => t.type === 'expense'),
      transfersIn: sum((t) => t.type === 'transfer' && t.toAccountId === account.id),
      transfersOut: sum((t) => t.type === 'transfer' && t.accountId === account.id),
      closing: closingBalance,
      closingConverted: converted ? roundMoney(converted, reporting.currency) : null,
    })
  })

  const compare = (kind: 'income' | 'expense'): CategoryComparison[] => {
    const before = categoryTotals(ledger, accounts, previous, reporting, kind)
    return categoryTotals(ledger, accounts, period, reporting, kind).map((item) => {
      const prior = before.find((c) => c.categoryId === item.categoryId)?.total ?? '0'
      return {
        ...item,
        previous: prior,
        change: ratio(subtractMoney(item.total, prior), prior),
      }
    })
  }

  // Budgets are set per month, so they are compared over the whole months touched.
  const months = range.from <= through ? monthsInRange(period) : []
  const lines = new Map<string, { limits: Money[]; spent: Money[]; missing: CurrencyCode[] }>()
  const budgetMissing: CurrencyCode[][] = []
  for (const budget of workspace.budgets) {
    if (!months.includes(budget.month)) continue
    const progress = budgetProgress(budget, ledger, accounts, rates)
    const key = `${budget.categoryId ?? ''}|${budget.currency}`
    const line = lines.get(key) ?? { limits: [], spent: [], missing: [] }
    line.limits.push(budget.amount)
    line.spent.push(progress.spent)
    lines.set(key, line)
    budgetMissing.push(progress.missing)
  }
  const budgets: BudgetSummary[] = [...lines.entries()]
    .map(([key, line]) => {
      const [categoryId, currency] = key.split('|') as [string, CurrencyCode]
      const limit = sumMoney(line.limits)
      const spent = sumMoney(line.spent)
      return {
        categoryId: categoryId || null,
        currency,
        months: line.limits.length,
        limit,
        spent,
        remaining: subtractMoney(limit, spent),
        ratio: ratio(spent, limit) ?? 0,
        status: budgetStatus(spent, limit),
      }
    })
    // The overall budget first, then the most used.
    .sort((a, b) => Number(!!a.categoryId) - Number(!!b.categoryId) || b.ratio - a.ratio)

  const goals: GoalSummary[] = workspace.goals
    .map((goal) => {
      const upTo = (date: ISODate) =>
        savedAmount(
          goal,
          workspace.contributions.filter((c) => c.date <= date),
        )
      const end = upTo(through)
      return {
        goal,
        start: upTo(dayBefore),
        added: sumMoney(
          workspace.contributions
            .filter((c) => c.goalId === goal.id && inRange(c.date, period))
            .map(signedContribution),
        ),
        end,
        ratio: ratio(end, goal.targetAmount) ?? 0,
      }
    })
    // A goal created after the period, with nothing recorded in it, did not exist yet.
    .filter((item) => item.goal.createdAt.slice(0, 10) <= through || item.added !== '0')

  const currencies = new Map(accounts.map((a) => [a.id, a.currency]))
  const largest = inPeriod
    .filter((t) => t.type === 'expense')
    .map((t) => {
      const tally = new Tally(reporting.currency, rates)
      return { t, value: tally.add(t.amount, currencies.get(t.accountId)!, t.date) }
    })
    .filter((entry) => entry.value !== null)
    .sort((a, b) => b.value!.cmp(a.value!))
    .slice(0, 5)
    .map((entry) => entry.t)

  const count = (type: Transaction['type']) => inPeriod.filter((t) => t.type === type).length

  return {
    range,
    through,
    previous,
    generatedOn: today,
    currency: reporting.currency,
    opening,
    closing,
    balanceChange,
    otherChange: subtractMoney(balanceChange, totals.net),
    totals,
    previousTotals,
    accounts: accountSummaries,
    expenseCategories: compare('expense'),
    incomeCategories: compare('income'),
    budgets,
    budgetMonths: months,
    goals,
    counts: { income: count('income'), expense: count('expense'), transfer: count('transfer') },
    largest,
    transactions: inPeriod,
    missing: mergeMissing(
      opening.missing,
      closing.missing,
      totals.missing,
      previousTotals.missing,
      ...budgetMissing,
    ),
  }
}
