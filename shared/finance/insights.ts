import type { DateRange, ISODate, Workspace, Transaction } from '../types/domain'
import { budgetProgress } from './budgets'
import { Tally } from './currency'
import { daysBetween, monthOf, previousRange, formatMonth } from './dates'
import { categoryTotals, periodTotals } from './ledger'
import { formatMoney, ratio, subtractMoney } from './money'
import { upcomingPayments } from './recurring'
import { goalProgress } from './savings'

export interface Insight {
  id: string
  tone: 'positive' | 'caution' | 'neutral'
  icon: string
  title: string
  detail: string
}

const percent = (value: number) => `${Math.round(Math.abs(value) * 100)}%`

/** Plain arithmetic over recorded data. No external services and no predictions. */
export function buildInsights(
  workspace: Workspace,
  transactions: Transaction[],
  range: DateRange,
  today: ISODate,
): Insight[] {
  const { accounts, categories, preferences, rates } = workspace
  const reporting = { currency: preferences.currency, rates }
  const money = (value: string) => formatMoney(value, reporting.currency)
  const categoryName = (id: string | null) =>
    categories.find((c) => c.id === id)?.name ?? 'Uncategorised'
  const insights: Insight[] = []

  const current = periodTotals(transactions, accounts, range, reporting)
  const prior = periodTotals(transactions, accounts, previousRange(range, today), reporting)

  const change = ratio(subtractMoney(current.expense, prior.expense), prior.expense)
  if (change !== null && Math.abs(change) >= 0.05 && current.count > 0) {
    insights.push({
      id: 'spending-change',
      tone: change > 0 ? 'caution' : 'positive',
      icon: change > 0 ? 'i-lucide-trending-up' : 'i-lucide-trending-down',
      title: `Spending is ${change > 0 ? 'up' : 'down'} ${percent(change)}`,
      detail: `${money(current.expense)} compared with ${money(prior.expense)} in the previous comparable period.`,
    })
  }

  const month = monthOf(today)
  const pressured = workspace.budgets
    .filter((b) => b.month === month)
    .map((b) => budgetProgress(b, transactions, accounts, rates))
    .filter((p) => p.status !== 'healthy')
    .sort((a, b) => b.ratio - a.ratio)
  const worst = pressured[0]
  if (worst) {
    const label = worst.budget.categoryId
      ? categoryName(worst.budget.categoryId)
      : 'Overall spending'
    insights.push({
      id: 'budget',
      tone: 'caution',
      icon: 'i-lucide-gauge',
      title: `${label} is at ${percent(worst.ratio)} of budget`,
      detail:
        worst.status === 'exceeded'
          ? `Over the ${formatMonth(month, 'MMMM')} limit by ${formatMoney(worst.remaining.replace('-', ''), worst.budget.currency)}.`
          : `${formatMoney(worst.remaining, worst.budget.currency)} left for ${formatMonth(month, 'MMMM')}.`,
    })
  }

  const top = categoryTotals(transactions, accounts, range, reporting)[0]
  if (top && top.share >= 0.2) {
    insights.push({
      id: 'top-category',
      tone: 'neutral',
      icon: 'i-lucide-chart-pie',
      title: `${categoryName(top.categoryId)} leads your spending`,
      detail: `${money(top.total)}, or ${percent(top.share)} of expenses in this period.`,
    })
  }

  if (current.savingsRate !== null) {
    const kept = current.savingsRate >= 0
    insights.push({
      id: 'savings-rate',
      tone: kept ? (current.savingsRate >= 0.2 ? 'positive' : 'neutral') : 'caution',
      icon: kept ? 'i-lucide-piggy-bank' : 'i-lucide-circle-alert',
      title: kept
        ? `You kept ${percent(current.savingsRate)} of income`
        : 'Expenses are higher than income',
      detail: kept
        ? `${money(current.net)} more came in than went out.`
        : `The shortfall for this period is ${money(current.net.replace('-', ''))}.`,
    })
  }

  const soon = upcomingPayments(workspace.recurring, today, 7).filter(
    (u) => u.rule.type === 'expense' && daysBetween(today, u.date) >= 0,
  )
  if (soon.length) {
    const tally = new Tally(reporting.currency, rates)
    for (const { rule } of soon) {
      const account = accounts.find((a) => a.id === rule.accountId)
      if (account) tally.add(rule.amount, account.currency)
    }
    insights.push({
      id: 'upcoming',
      tone: 'neutral',
      icon: 'i-lucide-calendar-clock',
      title: `${soon.length} payment${soon.length > 1 ? 's' : ''} due this week`,
      detail: `${money(tally.value)} scheduled over the next 7 days.`,
    })
  }

  const goal = workspace.goals
    .map((g) => goalProgress(g, workspace.contributions, today))
    .filter((p) => p.monthlyNeeded)
    .sort((a, b) => a.goal.targetDate!.localeCompare(b.goal.targetDate!))[0]
  if (goal) {
    insights.push({
      id: 'goal-pace',
      tone: 'neutral',
      icon: 'i-lucide-target',
      title: `${goal.goal.name}: ${formatMoney(goal.monthlyNeeded!, goal.goal.currency)} a month`,
      detail: `That pace reaches the target by ${formatMonth(monthOf(goal.goal.targetDate!))}.`,
    })
  }

  return insights.slice(0, 4)
}
