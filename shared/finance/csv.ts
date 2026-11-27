import type { TransactionInput } from '../schemas'
import { transactionSchema } from '../schemas'
import type { Account, Category, Transaction } from '../types/domain'
import { isISODate } from './dates'
import { DomainError } from './errors'
import { checkTransaction } from './rules'

/** RFC 4180 parser: quoted fields, escaped quotes, embedded line breaks. */
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let i = 0; i < source.length; i++) {
    const char = source[i]!
    if (quoted) {
      if (char !== '"') field += char
      else if (source[i + 1] === '"') {
        field += '"'
        i++
      } else quoted = false
    } else if (char === '"' && field === '') quoted = true
    else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += char
  }
  if (quoted) throw new DomainError('The file has an unclosed quoted value.')
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ''))
}

const FORMULA_START = /^[=+\-@\t\r]/

/** Quotes where needed and neutralises spreadsheet formula injection in free text. */
export function csvCell(value: string): string {
  const numeric = /^-?\d+(\.\d+)?$/.test(value)
  const safe = !numeric && FORMULA_START.test(value) ? `'${value}` : value
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export const toCsv = (rows: string[][]): string =>
  rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'

export const EXPORT_HEADERS = [
  'date',
  'type',
  'description',
  'amount',
  'currency',
  'account',
  'category',
  'to_account',
  'to_amount',
  'notes',
]

export function exportTransactionsCsv(
  transactions: Transaction[],
  accounts: Account[],
  categories: Category[],
): string {
  const account = new Map(accounts.map((a) => [a.id, a]))
  const category = new Map(categories.map((c) => [c.id, c.name]))
  return toCsv([
    EXPORT_HEADERS,
    ...transactions.map((t) => [
      t.date,
      t.type,
      t.description,
      t.amount,
      account.get(t.accountId)?.currency ?? '',
      account.get(t.accountId)?.name ?? '',
      (t.categoryId && category.get(t.categoryId)) || '',
      (t.toAccountId && account.get(t.toAccountId)?.name) || '',
      t.toAmount ?? '',
      t.notes,
    ]),
  ])
}

export type CsvDateOrder = 'iso' | 'dmy' | 'mdy'

export function parseCsvDate(value: string, order: CsvDateOrder): string | null {
  const parts = value.trim().split(/[-/.]/)
  if (parts.length !== 3) return null
  const yearFirst = parts[0]!.length === 4
  if (!yearFirst && order === 'iso') return null
  const [year, month, day] = yearFirst
    ? parts
    : order === 'dmy'
      ? [parts[2], parts[1], parts[0]]
      : [parts[2], parts[0], parts[1]]
  const iso = `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}`
  return isISODate(iso) ? iso : null
}

const HEADER_ALIASES: Record<string, string[]> = {
  date: ['date', 'transaction date', 'posted date'],
  description: ['description', 'payee', 'merchant', 'name', 'details'],
  amount: ['amount', 'value'],
  type: ['type'],
  account: ['account'],
  category: ['category'],
  to_account: ['to_account', 'to account', 'destination'],
  to_amount: ['to_amount', 'to amount'],
  notes: ['notes', 'note', 'memo'],
}

export interface ImportRow {
  line: number
  input: TransactionInput | null
  preview: { date: string; description: string; amount: string }
  error: string | null
  duplicate: boolean
}

export interface ImportOptions {
  accounts: Account[]
  categories: Category[]
  defaultAccountId: string
  dateOrder: CsvDateOrder
  existing: Transaction[]
}

const fingerprint = (t: {
  date: string
  accountId: string
  type: string
  amount: string
  description: string
}) => [t.date, t.accountId, t.type, Number(t.amount), t.description.trim().toLowerCase()].join('|')

export function readImport(text: string, options: ImportOptions): ImportRow[] {
  const [header, ...body] = parseCsv(text)
  if (!header || !body.length) throw new DomainError('The file has no data rows.')
  const names = header.map((h) => h.trim().toLowerCase())
  const column = Object.fromEntries(
    Object.entries(HEADER_ALIASES).map(([key, aliases]) => [
      key,
      names.findIndex((n) => aliases.includes(n)),
    ]),
  )
  const missing = ['date', 'description', 'amount'].filter((key) => column[key] === -1)
  if (missing.length) {
    throw new DomainError(`Missing required column: ${missing.join(', ')}.`)
  }

  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const seen = new Set(options.existing.map(fingerprint))

  return body.map((cells, index) => {
    const read = (key: string) => {
      const raw = (cells[column[key]!] ?? '').trim()
      return raw.startsWith("'") && FORMULA_START.test(raw.slice(1)) ? raw.slice(1) : raw
    }
    const preview = { date: read('date'), description: read('description'), amount: read('amount') }
    const row: ImportRow = { line: index + 2, input: null, preview, error: null, duplicate: false }
    try {
      const date = parseCsvDate(preview.date, options.dateOrder)
      if (!date) throw new DomainError('Unrecognised date')
      let amount = preview.amount.replace(/[,\s$€£¥]/g, '')
      const negative = amount.startsWith('-')
      amount = amount.replace(/^[+-]/, '')
      const rawType = read('type').toLowerCase()
      const type = rawType || (negative ? 'expense' : 'income')
      if (type !== 'income' && type !== 'expense' && type !== 'transfer') {
        throw new DomainError(`Unknown type "${rawType}"`)
      }
      const findAccount = (value: string) => {
        const match = options.accounts.find((a) => same(a.name, value))
        if (!match) throw new DomainError(`No account named "${value}"`)
        return match.id
      }
      const accountName = read('account')
      const accountId = accountName ? findAccount(accountName) : options.defaultAccountId

      let categoryId: string | null = null
      if (type !== 'transfer') {
        const wanted = read('category') || (type === 'expense' ? 'Other' : 'Other income')
        const match = options.categories.find((c) => c.kind === type && same(c.name, wanted))
        if (!match) throw new DomainError(`No ${type} category named "${wanted}"`)
        categoryId = match.id
      }

      const parsed = transactionSchema.safeParse({
        type,
        accountId,
        categoryId,
        amount,
        date,
        description: preview.description,
        notes: read('notes'),
        toAccountId:
          type === 'transfer' && read('to_account') ? findAccount(read('to_account')) : null,
        toAmount: type === 'transfer' && read('to_amount') ? read('to_amount') : null,
      })
      if (!parsed.success) throw new DomainError(parsed.error.issues[0]!.message)
      row.input = checkTransaction(parsed.data, options.accounts, options.categories)
      const key = fingerprint(row.input)
      row.duplicate = seen.has(key)
    } catch (error) {
      if (!(error instanceof DomainError)) throw error
      row.error = error.message
    }
    return row
  })
}
