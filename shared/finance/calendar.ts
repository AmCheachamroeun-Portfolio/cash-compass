import type {
  CurrencyCode,
  DateRange,
  ISODate,
  Money,
  SavingsGoal,
  Transaction,
  Workspace,
} from '../types/domain'
import { monthRange, shiftDays, parseDate } from './dates'
import { goalProgress } from './savings'
import { scheduledEntries } from './schedule'

export const CALENDAR_KINDS = ['income', 'expense', 'transfer', 'subscription', 'goal'] as const
export type CalendarKind = (typeof CALENDAR_KINDS)[number]

/**
 * `recorded` has happened. `planned` was entered with a later date, `scheduled` will be
 * recorded by a schedule, and `due` should have been recorded but has not been yet.
 */
export type CalendarStatus = 'recorded' | 'planned' | 'scheduled' | 'due'

export interface CalendarEvent {
  key: string
  date: ISODate
  kind: CalendarKind
  status: CalendarStatus
  title: string
  /** For a goal, the target amount. */
  amount: Money
  currency: CurrencyCode
  categoryId: string | null
  transaction?: Transaction
  goal?: SavingsGoal
  /** A goal that has already reached its target. */
  completed?: boolean
}

/** The whole weeks (Monday to Sunday) that show a month. */
export function monthGrid(month: string): DateRange {
  const { from, to } = monthRange(month)
  const weekday = (date: ISODate) => (parseDate(date).getDay() + 6) % 7
  return { from: shiftDays(from, -weekday(from)), to: shiftDays(to, 6 - weekday(to)) }
}

type Source = Pick<Workspace, 'accounts' | 'recurring' | 'goals' | 'contributions'>

/**
 * Everything dated within `range`. `ledger` must hold every transaction dated on or
 * after `range.from`.
 */
export function calendarEvents(
  workspace: Source,
  ledger: Transaction[],
  range: DateRange,
  today: ISODate,
): CalendarEvent[] {
  const accounts = new Map(workspace.accounts.map((a) => [a.id, a]))
  const rules = new Map(workspace.recurring.map((r) => [r.id, r]))
  const within = (date: ISODate) => date >= range.from && date <= range.to

  const recorded: CalendarEvent[] = ledger
    .filter((t) => within(t.date))
    .map((t) => ({
      key: t.id,
      date: t.date,
      kind:
        t.type === 'expense' && rules.get(t.recurringId ?? '')?.isSubscription
          ? 'subscription'
          : t.type,
      status: t.date > today ? 'planned' : 'recorded',
      title: t.description,
      amount: t.amount,
      currency: accounts.get(t.accountId)!.currency,
      categoryId: t.categoryId,
      transaction: t,
    }))

  const scheduled: CalendarEvent[] = scheduledEntries(
    workspace.recurring,
    workspace.accounts,
    ledger,
    today,
    range.to,
  )
    .filter((entry) => within(entry.date))
    .map(({ rule, date, due }) => ({
      key: `${rule.id}:${date}`,
      date,
      kind: rule.type === 'expense' && rule.isSubscription ? 'subscription' : rule.type,
      status: due ? 'due' : 'scheduled',
      title: rule.name,
      amount: rule.amount,
      currency: accounts.get(rule.accountId)!.currency,
      categoryId: rule.categoryId,
    }))

  const deadlines: CalendarEvent[] = workspace.goals
    .filter((goal) => goal.targetDate && within(goal.targetDate))
    .map((goal) => {
      const progress = goalProgress(goal, workspace.contributions, today)
      return {
        key: `goal:${goal.id}`,
        date: goal.targetDate!,
        kind: 'goal',
        status: goal.targetDate! < today ? 'recorded' : 'scheduled',
        title: goal.name,
        amount: goal.targetAmount,
        currency: goal.currency,
        categoryId: null,
        goal,
        completed: progress.completed,
      }
    })

  return [...deadlines, ...recorded, ...scheduled].sort((a, b) => a.date.localeCompare(b.date))
}
