import { intlTag, type Language, type Translate } from '../i18n'
import type { CurrencyCode, DateRange, ISODate, Workspace, Transaction } from '../types/domain'
import { budgetProgress } from './budgets'
import { categoryLabel } from './categories'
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
  { t, language }: { t: Translate; language: Language },
): Insight[] {
  const { accounts, categories, preferences, rates } = workspace
  const reporting = { currency: preferences.currency, rates }
  const money = (value: string, currency: CurrencyCode = reporting.currency) =>
    formatMoney(value, currency, { locale: intlTag(language) })
  const categoryName = (id: string | null) => {
    const category = categories.find((c) => c.id === id)
    return category ? categoryLabel(category, t) : t('term.uncategorised')
  }
  const insights: Insight[] = []

  const current = periodTotals(transactions, accounts, range, reporting)
  const prior = periodTotals(transactions, accounts, previousRange(range, today), reporting)

  const change = ratio(subtractMoney(current.expense, prior.expense), prior.expense)
  if (change !== null && Math.abs(change) >= 0.05 && current.count > 0) {
    insights.push({
      id: 'spending-change',
      tone: change > 0 ? 'caution' : 'positive',
      icon: change > 0 ? 'i-lucide-trending-up' : 'i-lucide-trending-down',
      title: t(change > 0 ? 'insight.spendingUp' : 'insight.spendingDown', {
        percent: percent(change),
      }),
      detail: t('insight.compared', {
        current: money(current.expense),
        previous: money(prior.expense),
      }),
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
      : t('insight.overallSpending')
    insights.push({
      id: 'budget',
      tone: 'caution',
      icon: 'i-lucide-gauge',
      title: t('insight.ofBudget', { name: label, percent: percent(worst.ratio) }),
      detail: t(worst.status === 'exceeded' ? 'insight.over' : 'insight.left', {
        month: formatMonth(month, 'MMMM', language),
        amount: money(worst.remaining.replace('-', ''), worst.budget.currency),
      }),
    })
  }

  const top = categoryTotals(transactions, accounts, range, reporting)[0]
  if (top && top.share >= 0.2) {
    insights.push({
      id: 'top-category',
      tone: 'neutral',
      icon: 'i-lucide-chart-pie',
      title: t('insight.leads', { name: categoryName(top.categoryId) }),
      detail: t('insight.leadsDetail', { amount: money(top.total), percent: percent(top.share) }),
    })
  }

  if (current.savingsRate !== null) {
    const kept = current.savingsRate >= 0
    insights.push({
      id: 'savings-rate',
      tone: kept ? (current.savingsRate >= 0.2 ? 'positive' : 'neutral') : 'caution',
      icon: kept ? 'i-lucide-piggy-bank' : 'i-lucide-circle-alert',
      title: kept
        ? t('insight.kept', { percent: percent(current.savingsRate) })
        : t('insight.shortfall'),
      detail: t(kept ? 'insight.keptDetail' : 'insight.shortfallDetail', {
        amount: money(current.net.replace('-', '')),
      }),
    })
  }

  const soon = upcomingPayments(workspace.recurring, today, 7).filter(
    (u) => u.rule.type === 'expense' && daysBetween(today, u.date) >= 0,
  )
  if (soon.length) {
    const tally = new Tally(reporting.currency, rates)
    for (const { rule } of soon) {
      const account = accounts.find((a) => a.id === rule.accountId)
      if (account) tally.add(rule.amount, account.currency, today)
    }
    insights.push({
      id: 'upcoming',
      tone: 'neutral',
      icon: 'i-lucide-calendar-clock',
      title: t('insight.dueWeek', { count: soon.length }),
      detail: t('insight.dueDetail', { amount: money(tally.value) }),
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
      title: t('insight.pace', {
        name: goal.goal.name,
        amount: money(goal.monthlyNeeded!, goal.goal.currency),
      }),
      detail: t('insight.paceDetail', {
        month: formatMonth(monthOf(goal.goal.targetDate!), 'MMMM yyyy', language),
      }),
    })
  }

  return insights.slice(0, 4)
}
