import { checkTransaction } from '#shared/finance/rules'
import { DomainError } from '#shared/finance/errors'
import type { TransactionInput, transactionQuerySchema } from '#shared/schemas'
import type { Page, Transaction } from '#shared/types/domain'
import type { z } from 'zod'
import type { ApiContext } from '../utils/api'
import { affected, dbError, fetchAll, unwrap } from '../utils/db'
import { COLUMNS, toTransaction, type Row } from './mappers'
import { listAccounts, listCategories } from './reference'
import { removeUnusedReceipt, assertOwnReceipt } from './receipts'

type Query = z.output<typeof transactionQuerySchema>

function filtered({ db }: ApiContext, query: Query, count = false) {
  let request = db
    .from('transaction_feed')
    .select(COLUMNS.transactions, count ? { count: 'exact' } : undefined)
  if (query.search) {
    const needle = query.search.toLowerCase().replace(/[\\%_]/g, '\\$&')
    request = request.ilike('search_text', `%${needle}%`)
  }
  if (query.accountId) {
    request = request.or(
      `account_id.eq.${query.accountId},destination_account_id.eq.${query.accountId}`,
    )
  }
  if (query.categoryId) request = request.eq('category_id', query.categoryId)
  if (query.type) request = request.eq('type', query.type)
  if (query.from) request = request.gte('date', query.from)
  if (query.to) request = request.lte('date', query.to)
  if (query.minAmount) request = request.filter('amount', 'gte', query.minAmount)
  if (query.maxAmount) request = request.filter('amount', 'lte', query.maxAmount)
  const ascending = query.direction === 'asc'
  return request
    .order(query.sort, { ascending })
    .order('created_at', { ascending })
    .order('id', { ascending })
}

export async function listTransactions(
  context: ApiContext,
  query: Query,
): Promise<Page<Transaction>> {
  const start = (query.page - 1) * query.pageSize
  const { data, count, error } = await filtered(context, query, true).range(
    start,
    start + query.pageSize - 1,
  )
  // PGRST103: the page is past the end, for example after deleting the last row.
  if (error && error.code !== 'PGRST103') throw dbError(error)
  return {
    items: ((data ?? []) as unknown as Row[]).map(toTransaction),
    total: count ?? start,
    page: query.page,
    pageSize: query.pageSize,
  }
}

export async function exportTransactions(context: ApiContext, query: Query) {
  const rows = await fetchAll((a, b) => filtered(context, query).range(a, b))
  return (rows as unknown as Row[]).map(toTransaction)
}

export async function ledger({ db }: ApiContext, from: string) {
  const rows = await fetchAll((a, b) =>
    db
      .from('transaction_feed')
      .select(COLUMNS.transactions)
      .gte('date', from)
      .order('date', { ascending: false })
      .order('id')
      .range(a, b),
  )
  return (rows as unknown as Row[]).map(toTransaction)
}

async function findTransaction({ db }: ApiContext, id: string): Promise<Transaction> {
  const row = await unwrap(
    db.from('transaction_feed').select(COLUMNS.transactions).eq('id', id).maybeSingle(),
  ).catch(() => null)
  if (!row) throw new DomainError('That transaction could not be found.', 404)
  return toTransaction(row as unknown as Row)
}

export async function saveTransaction(context: ApiContext, input: TransactionInput, id?: string) {
  const [accounts, categories, existing] = await Promise.all([
    listAccounts(context),
    listCategories(context),
    id ? findTransaction(context, id) : null,
  ])
  const kept = existing
    ? [existing.accountId, ...(existing.toAccountId ? [existing.toAccountId] : [])]
    : []
  const checked = checkTransaction(input, accounts, categories, kept)
  if (checked.receiptPath) assertOwnReceipt(context, checked.receiptPath)

  const savedId = await unwrap(
    context.db.rpc('save_transaction', { p_id: id ?? null, p_data: checked }),
  )
  if (existing?.receiptPath && existing.receiptPath !== checked.receiptPath) {
    await removeUnusedReceipt(context, existing.receiptPath)
  }
  return findTransaction(context, savedId)
}

export async function deleteTransaction(context: ApiContext, id: string): Promise<void> {
  const existing = await findTransaction(context, id)
  await affected(context.db.from('transactions').delete().eq('id', id).select('id'))
  if (existing.receiptPath) await removeUnusedReceipt(context, existing.receiptPath)
}

export async function importTransactions(context: ApiContext, rows: TransactionInput[]) {
  const [accounts, categories] = await Promise.all([listAccounts(context), listCategories(context)])
  const checked = rows.map((row, index) => {
    try {
      return checkTransaction({ ...row, receiptPath: null }, accounts, categories)
    } catch (error) {
      if (error instanceof DomainError) {
        throw new DomainError(`Row ${index + 1}: ${error.message}`)
      }
      throw error
    }
  })
  return unwrap(context.db.rpc('import_transactions', { p_rows: checked }))
}
