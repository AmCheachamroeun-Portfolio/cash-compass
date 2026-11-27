import Big from 'big.js'
import { endOfMonth } from 'date-fns'
import type {
  Account,
  AccountWithBalance,
  CategoryKind,
  CurrencyCode,
  DateRange,
  ExchangeRate,
  ISODate,
  Money,
  Transaction,
} from '../types/domain'
import { ACCOUNT_TYPES } from './constants'
import { Tally } from './currency'
import {
  daysBetween,
  inRange,
  monthOf,
  monthsInRange,
  parseDate,
  shiftDays,
  toISODate,
  todayISO,
} from './dates'
import { ratio, subtractMoney, toMoney } from './money'

export interface Reporting {
  currency: CurrencyCode
  rates: ExchangeRate[]
}

export const isLiability = (account: Pick<Account, 'type'>): boolean =>
  ACCOUNT_TYPES.find((type) => type.value === account.type)?.liability ?? false

/** The parts of a transaction that move balances. */
export type Movement = Pick<
  Transaction,
  'type' | 'accountId' | 'amount' | 'toAccountId' | 'toAmount'
>

/** How one transaction changes the balance of one account. */
export function effectOn(transaction: Movement, accountId: string): Big {
  let effect = new Big(0)
  if (transaction.accountId === accountId) {
    effect =
      transaction.type === 'income'
        ? effect.plus(transaction.amount)
        : effect.minus(transaction.amount)
  }
  if (transaction.type === 'transfer' && transaction.toAccountId === accountId) {
    effect = effect.plus(transaction.toAmount ?? transaction.amount)
  }
  return effect
}

function touchedAccounts(transaction: Transaction): string[] {
  return transaction.toAccountId
    ? [transaction.accountId, transaction.toAccountId]
    : [transaction.accountId]
}

export function withBalances(
  accounts: Account[],
  transactions: Transaction[],
): AccountWithBalance[] {
  const balances = new Map(accounts.map((a) => [a.id, new Big(a.initialBalance)]))
  for (const transaction of transactions) {
    for (const id of touchedAccounts(transaction)) {
      const current = balances.get(id)
      if (current) balances.set(id, current.plus(effectOn(transaction, id)))
    }
  }
  return accounts.map((account) => ({ ...account, balance: toMoney(balances.get(account.id)!) }))
}

export interface NetWorth {
  assets: Money
  /** Amount owed, as a positive figure. */
  liabilities: Money
  net: Money
  missing: CurrencyCode[]
}

/** An archived account counts towards history up to the day it was archived. */
export const isCountedOn = (account: Pick<Account, 'archivedAt'>, date: ISODate): boolean =>
  !account.archivedAt || date < toISODate(new Date(account.archivedAt))

/**
 * What the accounts are worth at the rates that apply on `asOf`. Archived accounts are
 * excluded. A credit card in credit counts as an asset rather than as a negative debt.
 */
export function netWorth(
  accounts: AccountWithBalance[],
  { currency, rates }: Reporting,
  asOf: ISODate = todayISO(),
): NetWorth {
  const assets = new Tally(currency, rates)
  const liabilities = new Tally(currency, rates)
  for (const account of accounts) {
    if (!isCountedOn(account, asOf)) continue
    const balance = new Big(account.balance)
    if (isLiability(account) && balance.lt(0)) {
      liabilities.add(balance.times(-1), account.currency, asOf)
    } else assets.add(balance, account.currency, asOf)
  }
  return {
    assets: assets.value,
    liabilities: liabilities.value,
    net: subtractMoney(assets.value, liabilities.value),
    missing: [...new Set([...assets.missing, ...liabilities.missing])],
  }
}

const currencyIndex = (accounts: Account[]) => new Map(accounts.map((a) => [a.id, a.currency]))

export interface PeriodTotals {
  income: Money
  expense: Money
  net: Money
  /** Net cash flow as a share of income. `null` when there is no income. */
  savingsRate: number | null
  count: number
  missing: CurrencyCode[]
}

/** Transfers move money between accounts, so they are neither income nor expense. */
export function periodTotals(
  transactions: Transaction[],
  accounts: Account[],
  range: DateRange,
  { currency, rates }: Reporting,
): PeriodTotals {
  const currencies = currencyIndex(accounts)
  const income = new Tally(currency, rates)
  const expense = new Tally(currency, rates)
  let count = 0
  for (const transaction of transactions) {
    if (transaction.type === 'transfer' || !inRange(transaction.date, range)) continue
    const source = currencies.get(transaction.accountId)
    if (!source) continue
    count += 1
    const side = transaction.type === 'income' ? income : expense
    side.add(transaction.amount, source, transaction.date)
  }
  const net = subtractMoney(income.value, expense.value)
  return {
    income: income.value,
    expense: expense.value,
    net,
    savingsRate: ratio(net, income.value),
    count,
    missing: [...new Set([...income.missing, ...expense.missing])],
  }
}

export interface CategoryTotal {
  categoryId: string | null
  total: Money
  share: number
  count: number
}

export function categoryTotals(
  transactions: Transaction[],
  accounts: Account[],
  range: DateRange,
  reporting: Reporting,
  kind: CategoryKind = 'expense',
): CategoryTotal[] {
  const currencies = currencyIndex(accounts)
  const groups = new Map<string | null, { tally: Tally; count: number }>()
  const overall = new Tally(reporting.currency, reporting.rates)
  for (const transaction of transactions) {
    if (transaction.type !== kind || !inRange(transaction.date, range)) continue
    const source = currencies.get(transaction.accountId)
    if (!source || overall.add(transaction.amount, source, transaction.date) === null) continue
    const group = groups.get(transaction.categoryId) ?? {
      tally: new Tally(reporting.currency, reporting.rates),
      count: 0,
    }
    group.tally.add(transaction.amount, source, transaction.date)
    group.count += 1
    groups.set(transaction.categoryId, group)
  }
  return [...groups.entries()]
    .map(([categoryId, { tally, count }]) => ({
      categoryId,
      total: tally.value,
      share: ratio(tally.value, overall.value) ?? 0,
      count,
    }))
    .sort((a, b) => new Big(b.total).cmp(a.total))
}

export interface MonthTotals extends PeriodTotals {
  month: string
}

export function monthlySeries(
  transactions: Transaction[],
  accounts: Account[],
  range: DateRange,
  reporting: Reporting,
): MonthTotals[] {
  const byMonth = new Map<string, Transaction[]>()
  for (const transaction of transactions) {
    if (!inRange(transaction.date, range)) continue
    const key = monthOf(transaction.date)
    const bucket = byMonth.get(key)
    if (bucket) bucket.push(transaction)
    else byMonth.set(key, [transaction])
  }
  return monthsInRange(range).map((month) => ({
    month,
    ...periodTotals(byMonth.get(month) ?? [], accounts, range, reporting),
  }))
}

/**
 * Accounts with the balance each held at the end of `date`, found by undoing everything
 * dated later. `transactions` must include everything dated after `date`.
 */
export function balancesOn(
  accounts: AccountWithBalance[],
  transactions: Transaction[],
  date: ISODate,
): AccountWithBalance[] {
  const balances = new Map(accounts.map((a) => [a.id, new Big(a.balance)]))
  for (const transaction of transactions) {
    if (transaction.date <= date) continue
    for (const id of touchedAccounts(transaction)) {
      const current = balances.get(id)
      if (current) balances.set(id, current.minus(effectOn(transaction, id)))
    }
  }
  return accounts.map((a) => ({ ...a, balance: toMoney(balances.get(a.id)!) }))
}

/** Dates to sample between two days: daily, weekly or month-end depending on length. */
export function samplePoints({ from, to }: DateRange): ISODate[] {
  if (from > to) return []
  const length = daysBetween(from, to)
  const points: ISODate[] = []
  if (length <= 92) {
    for (let day = from; day <= to; day = shiftDays(day, 1)) points.push(day)
  } else if (length <= 400) {
    for (let day = to; day >= from; day = shiftDays(day, -7)) points.unshift(day)
    if (points[0] !== from) points.unshift(from)
  } else {
    for (const month of monthsInRange({ from, to })) {
      const end = toISODate(endOfMonth(parseDate(`${month}-01`)))
      points.push(end > to ? to : end)
    }
  }
  return points
}

export interface BalancePoint {
  date: ISODate
  balance: Money
}

/**
 * Walks backwards from today's balances by undoing later transactions.
 * `transactions` must include everything dated after `range.from`.
 * Each point uses the exchange rates that apply on its own date. A date for which a
 * balance cannot be converted is left out rather than shown as a partial total.
 */
export function balanceHistory(
  accounts: AccountWithBalance[],
  transactions: Transaction[],
  range: DateRange,
  { currency, rates }: Reporting,
): BalancePoint[] {
  const balances = new Map(accounts.map((a) => [a.id, new Big(a.balance)]))
  const newestFirst = [...transactions].sort((a, b) => b.date.localeCompare(a.date))
  const points: BalancePoint[] = []
  let cursor = 0

  for (const date of samplePoints(range).reverse()) {
    while (cursor < newestFirst.length && newestFirst[cursor]!.date > date) {
      const transaction = newestFirst[cursor]!
      for (const id of touchedAccounts(transaction)) {
        const current = balances.get(id)
        if (current) balances.set(id, current.minus(effectOn(transaction, id)))
      }
      cursor += 1
    }
    const total = new Tally(currency, rates)
    for (const account of accounts) {
      const balance = balances.get(account.id)!
      // Nothing held needs no rate.
      if (isCountedOn(account, date) && !balance.eq(0)) {
        total.add(balance, account.currency, date)
      }
    }
    if (!total.missing.length) points.push({ date, balance: total.value })
  }
  return points.reverse()
}
