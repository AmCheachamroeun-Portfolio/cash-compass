import type {
  Account,
  Budget,
  Category,
  Contribution,
  ExchangeRate,
  RecurringRule,
  SavingsGoal,
  Transaction,
} from '#shared/types/domain'

// Column lists cast numerics to text so JavaScript receives exact decimals.
export const COLUMNS = {
  accounts: 'id,name,type,currency,initial_balance::text,icon,color,archived_at',
  categories: 'id,name,kind,icon,color,is_default,archived_at',
  transactions:
    'id,type,account_id,category_id,amount_text,date,description,notes,destination_account_id,destination_amount_text,receipt_path,recurring_id,occurrence_date,created_at',
  budgets: 'id,month,category_id,amount::text,currency',
  goals:
    'id,name,target_amount::text,initial_amount::text,currency,target_date,icon,color,created_at',
  contributions: 'id,goal_id,kind,amount::text,date,note',
  recurring:
    'id,name,type,amount::text,account_id,category_id,frequency,interval_count,start_date,end_date,next_date,status,is_subscription,notes',
  rates: 'id,base,quote,rate::text,effective_date',
} as const

/** Database rows are constrained by CHECKs, so they are narrowed here in one place. */
export type Row = Record<string, unknown>
const as = <T>(value: unknown) => value as T

/** Removes the zero padding numeric(19,4) adds: "12.5000" becomes "12.5". */
export const trimDecimal = (value: unknown): string => {
  const text = String(value)
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text
}

export const toAccount = (r: Row): Account => ({
  id: as(r.id),
  name: as(r.name),
  type: as(r.type),
  currency: as(r.currency),
  initialBalance: trimDecimal(r.initial_balance),
  icon: as(r.icon),
  color: as(r.color),
  archivedAt: as(r.archived_at),
})

export const toCategory = (r: Row): Category => ({
  id: as(r.id),
  name: as(r.name),
  kind: as(r.kind),
  icon: as(r.icon),
  color: as(r.color),
  isDefault: as(r.is_default),
  archivedAt: as(r.archived_at),
})

export const toTransaction = (r: Row): Transaction => ({
  id: as(r.id),
  type: as(r.type),
  accountId: as(r.account_id),
  categoryId: as(r.category_id),
  amount: trimDecimal(r.amount_text),
  date: as(r.date),
  description: as(r.description),
  notes: as(r.notes),
  toAccountId: as(r.destination_account_id),
  toAmount: r.destination_amount_text ? trimDecimal(r.destination_amount_text) : null,
  receiptPath: as(r.receipt_path),
  recurringId: as(r.recurring_id),
  occurrenceDate: as(r.occurrence_date),
  createdAt: as(r.created_at),
})

export const toBudget = (r: Row): Budget => ({
  id: as(r.id),
  month: String(r.month).slice(0, 7),
  categoryId: as(r.category_id),
  amount: trimDecimal(r.amount),
  currency: as(r.currency),
})

export const toGoal = (r: Row): SavingsGoal => ({
  id: as(r.id),
  name: as(r.name),
  targetAmount: trimDecimal(r.target_amount),
  initialAmount: trimDecimal(r.initial_amount),
  currency: as(r.currency),
  targetDate: as(r.target_date),
  icon: as(r.icon),
  color: as(r.color),
  createdAt: as(r.created_at),
})

export const toContribution = (r: Row): Contribution => ({
  id: as(r.id),
  goalId: as(r.goal_id),
  kind: as(r.kind),
  amount: trimDecimal(r.amount),
  date: as(r.date),
  note: as(r.note),
})

export const toRecurring = (r: Row): RecurringRule => ({
  id: as(r.id),
  name: as(r.name),
  type: as(r.type),
  amount: trimDecimal(r.amount),
  accountId: as(r.account_id),
  categoryId: as(r.category_id),
  frequency: as(r.frequency),
  interval: as(r.interval_count),
  startDate: as(r.start_date),
  endDate: as(r.end_date),
  nextDate: as(r.next_date),
  status: as(r.status),
  isSubscription: as(r.is_subscription),
  notes: as(r.notes),
})

export const toRate = (r: Row): ExchangeRate => ({
  id: as(r.id),
  base: as(r.base),
  quote: as(r.quote),
  rate: trimDecimal(r.rate),
  effectiveDate: as(r.effective_date),
})
