import Big from 'big.js'
import type { Page, Transaction, TransactionQuery } from '../types/domain'

export const searchText = (t: Pick<Transaction, 'description' | 'notes'>): string =>
  `${t.description} ${t.notes}`.toLowerCase()

export function filterTransactions(
  transactions: Transaction[],
  query: Partial<TransactionQuery>,
): Transaction[] {
  const needle = query.search?.trim().toLowerCase()
  return transactions.filter(
    (t) =>
      (!needle || searchText(t).includes(needle)) &&
      (!query.accountId || t.accountId === query.accountId || t.toAccountId === query.accountId) &&
      (!query.categoryId || t.categoryId === query.categoryId) &&
      (!query.type || t.type === query.type) &&
      (!query.from || t.date >= query.from) &&
      (!query.to || t.date <= query.to) &&
      (!query.minAmount || new Big(t.amount).gte(query.minAmount)) &&
      (!query.maxAmount || new Big(t.amount).lte(query.maxAmount)),
  )
}

export function sortTransactions(
  transactions: Transaction[],
  sort: TransactionQuery['sort'] = 'date',
  direction: TransactionQuery['direction'] = 'desc',
): Transaction[] {
  const factor = direction === 'asc' ? 1 : -1
  return [...transactions].sort((a, b) => {
    const primary =
      sort === 'amount' ? new Big(a.amount).cmp(b.amount) : a.date.localeCompare(b.date)
    return factor * (primary || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))
  })
}

export function paginate<T>(items: T[], page: number, pageSize: number): Page<T> {
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize }
}
