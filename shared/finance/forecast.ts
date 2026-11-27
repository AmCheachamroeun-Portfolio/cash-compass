import Big from 'big.js'
import type {
  AccountWithBalance,
  CurrencyCode,
  ISODate,
  Money,
  Transaction,
  TransactionType,
  Workspace,
} from '../types/domain'
import { Tally } from './currency'
import { shiftDays } from './dates'
import { balancesOn, effectOn, isLiability, netWorth } from './ledger'
import { toMoney } from './money'
import { scheduledEntries } from './schedule'

export const FORECAST_HORIZONS = [30, 60, 90] as const
export type ForecastHorizon = (typeof FORECAST_HORIZONS)[number]

/** Money expected to move: either entered with a later date or due from a schedule. */
export interface ForecastEvent {
  key: string
  /** The day it is applied. Overdue entries count today. */
  date: ISODate
  scheduledDate: ISODate
  source: 'recorded' | 'scheduled'
  type: TransactionType
  name: string
  amount: Money
  currency: CurrencyCode
  accountId: string
  toAccountId: string | null
  toAmount: Money | null
  categoryId: string | null
  isSubscription: boolean
  due: boolean
}

export interface ForecastPoint {
  date: ISODate
  /** Balance at the end of the day. */
  balance: Money
}

/** The first day an account (or the combined balance) would be below zero. */
export interface ForecastWarning {
  /** `null` for the combined balance. */
  accountId: string | null
  date: ISODate
  balance: Money
  currency: CurrencyCode
}

export interface Forecast {
  from: ISODate
  to: ISODate
  /** The reporting currency, or the account's own when one account is chosen. */
  currency: CurrencyCode
  startBalance: Money
  endBalance: Money
  income: Money
  expense: Money
  net: Money
  lowest: ForecastPoint
  points: ForecastPoint[]
  events: ForecastEvent[]
  warnings: ForecastWarning[]
  missing: CurrencyCode[]
}

type Source = Pick<Workspace, 'accounts' | 'recurring' | 'rates' | 'preferences'>

/**
 * Projects balances day by day from what is already known: today's balances, entries
 * dated in the future and active schedules. Nothing is estimated.
 *
 * `ledger` must hold every transaction dated today or later.
 */
export function buildForecast(
  workspace: Source,
  ledger: Transaction[],
  today: ISODate,
  days: number,
  accountId?: string,
): Forecast {
  const { rates, preferences } = workspace
  const to = shiftDays(today, days)
  const active = workspace.accounts.filter((a) => !a.archivedAt)
  const selected = accountId ? active.find((a) => a.id === accountId) : undefined
  const included: AccountWithBalance[] = selected ? [selected] : active
  const currency = selected?.currency ?? preferences.currency

  const byId = new Map(workspace.accounts.map((a) => [a.id, a]))
  const includedIds = new Set(included.map((a) => a.id))
  const touches = (ids: (string | null)[]) => ids.some((id) => id && includedIds.has(id))

  const recorded: ForecastEvent[] = ledger
    .filter((t) => t.date > today && t.date <= to && touches([t.accountId, t.toAccountId]))
    .map((t) => ({
      key: t.id,
      date: t.date,
      scheduledDate: t.date,
      source: 'recorded',
      type: t.type,
      name: t.description,
      amount: t.amount,
      currency: byId.get(t.accountId)!.currency,
      accountId: t.accountId,
      toAccountId: t.toAccountId,
      toAmount: t.toAmount,
      categoryId: t.categoryId,
      isSubscription: workspace.recurring.some((r) => r.id === t.recurringId && r.isSubscription),
      due: false,
    }))
  const scheduled: ForecastEvent[] = scheduledEntries(
    workspace.recurring,
    workspace.accounts,
    ledger,
    today,
    to,
  )
    .filter(({ rule }) => touches([rule.accountId]))
    .map(({ rule, date, due }) => ({
      key: `${rule.id}:${date}`,
      date: due ? today : date,
      scheduledDate: date,
      source: 'scheduled',
      type: rule.type,
      name: rule.name,
      amount: rule.amount,
      currency: byId.get(rule.accountId)!.currency,
      accountId: rule.accountId,
      toAccountId: null,
      toAmount: null,
      categoryId: rule.categoryId,
      isSubscription: rule.isSubscription,
      due,
    }))
  const events = [...recorded, ...scheduled].sort(
    (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
  )

  const missing = new Set<CurrencyCode>()
  const balances = new Map(
    balancesOn(included, ledger, today).map((a) => [a.id, new Big(a.balance)]),
  )
  // Today's rates are used throughout: future rates are not known.
  const total = () => {
    const worth = netWorth(
      included.map((a) => ({ ...a, balance: toMoney(balances.get(a.id)!) })),
      { currency, rates },
      today,
    )
    worth.missing.forEach((code) => missing.add(code))
    return worth.net
  }
  const startBalance = total()

  const warnings: ForecastWarning[] = []
  const warned = new Set<string | null>()
  const warn = (id: string | null, date: ISODate, balance: Money, code: CurrencyCode) => {
    if (warned.has(id) || !new Big(balance).lt(0)) return
    warned.add(id)
    warnings.push({ accountId: id, date, balance, currency: code })
  }

  const points: ForecastPoint[] = []
  for (let date = today; date <= to; date = shiftDays(date, 1)) {
    for (const event of events) {
      if (event.date !== date) continue
      for (const id of new Set([event.accountId, event.toAccountId])) {
        const current = id ? balances.get(id) : undefined
        if (current) balances.set(id!, current.plus(effectOn(event, id!)))
      }
    }
    const balance = total()
    points.push({ date, balance })
    // Owing money on a credit card is expected, so only other accounts are flagged.
    for (const account of included) {
      if (!isLiability(account)) {
        warn(account.id, date, toMoney(balances.get(account.id)!), account.currency)
      }
    }
    if (!selected) warn(null, date, balance, currency)
  }

  const sumOf = (type: 'income' | 'expense') => {
    const tally = new Tally(currency, rates)
    for (const event of events) {
      if (event.type === type) tally.add(event.amount, event.currency, today)
    }
    tally.missing.forEach((code) => missing.add(code))
    return tally.value
  }
  const income = sumOf('income')
  const expense = sumOf('expense')

  return {
    from: today,
    to,
    currency,
    startBalance,
    endBalance: points.at(-1)!.balance,
    income,
    expense,
    net: toMoney(new Big(income).minus(expense)),
    lowest: points.reduce((low, p) => (new Big(p.balance).lt(low.balance) ? p : low)),
    points,
    events,
    warnings,
    missing: [...missing],
  }
}
