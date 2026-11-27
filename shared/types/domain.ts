import type {
  ACCOUNT_TYPES,
  COLOR_KEYS,
  CURRENCY_CODES,
  DATE_FORMATS,
  FREQUENCIES,
  NotificationCategory,
} from '../finance/constants'

export type CurrencyCode = (typeof CURRENCY_CODES)[number]
export type AccountType = (typeof ACCOUNT_TYPES)[number]['value']
export type Frequency = (typeof FREQUENCIES)[number]
export type ColorKey = (typeof COLOR_KEYS)[number]
export type DateFormat = (typeof DATE_FORMATS)[number]['value']
export type ThemePreference = 'system' | 'light' | 'dark'
export type CategoryKind = 'income' | 'expense'
export type TransactionType = CategoryKind | 'transfer'

/** Calendar date, `yyyy-MM-dd`. */
export type ISODate = string
/** Decimal amount kept as a string so no precision is lost. */
export type Money = string

export interface Profile {
  id: string
  displayName: string
  email: string
  onboardedAt: string | null
}

export interface Preferences {
  currency: CurrencyCode
  theme: ThemePreference
  dateFormat: DateFormat
  defaultMonthlyBudget: Money | null
}

export interface Account {
  id: string
  name: string
  type: AccountType
  currency: CurrencyCode
  /** Signed. Money owed on a credit card is negative. */
  initialBalance: Money
  icon: string
  color: ColorKey | null
  archivedAt: string | null
}

export interface AccountWithBalance extends Account {
  balance: Money
}

export interface Category {
  id: string
  name: string
  kind: CategoryKind
  icon: string
  color: ColorKey
  isDefault: boolean
  archivedAt: string | null
}

export interface Transaction {
  id: string
  type: TransactionType
  /** For transfers, the account money leaves. */
  accountId: string
  categoryId: string | null
  /** Always positive, in the currency of `accountId`. */
  amount: Money
  date: ISODate
  description: string
  notes: string
  toAccountId: string | null
  /** Amount received, in the destination account's currency. */
  toAmount: Money | null
  receiptPath: string | null
  recurringId: string | null
  occurrenceDate: ISODate | null
  createdAt: string
}

export interface Budget {
  id: string
  /** `yyyy-MM` */
  month: string
  /** `null` is the overall monthly budget. */
  categoryId: string | null
  amount: Money
  currency: CurrencyCode
}

export interface SavingsGoal {
  id: string
  name: string
  targetAmount: Money
  initialAmount: Money
  currency: CurrencyCode
  targetDate: ISODate | null
  icon: string
  color: ColorKey
  createdAt: string
}

export interface Contribution {
  id: string
  goalId: string
  kind: 'contribution' | 'withdrawal'
  amount: Money
  date: ISODate
  note: string
}

export interface RecurringRule {
  id: string
  name: string
  type: CategoryKind
  amount: Money
  accountId: string
  categoryId: string | null
  frequency: Frequency
  interval: number
  startDate: ISODate
  endDate: ISODate | null
  /** `null` once the schedule has ended. */
  nextDate: ISODate | null
  status: 'active' | 'paused'
  isSubscription: boolean
  notes: string
}

export interface ExchangeRate {
  id: string
  base: CurrencyCode
  quote: CurrencyCode
  /** One unit of `base` equals `rate` units of `quote`. */
  rate: string
  /** First day the rate applies. `null` is the opening rate, used when no dated rate does. */
  effectiveDate: ISODate | null
}

export interface NotificationSettings {
  /** Keys of notices that have been read. */
  read: string[]
  /** Groups of notices that are switched off. */
  muted: NotificationCategory[]
}

export interface Workspace {
  profile: Profile
  preferences: Preferences
  accounts: AccountWithBalance[]
  categories: Category[]
  budgets: Budget[]
  goals: SavingsGoal[]
  contributions: Contribution[]
  recurring: RecurringRule[]
  rates: ExchangeRate[]
  notifications: NotificationSettings
}

export interface TransactionQuery {
  search?: string
  accountId?: string
  categoryId?: string
  type?: TransactionType
  minAmount?: Money
  maxAmount?: Money
  from?: ISODate
  to?: ISODate
  sort: 'date' | 'amount'
  direction: 'asc' | 'desc'
  page: number
  pageSize: number
}

export interface Page<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface DateRange {
  from: ISODate
  to: ISODate
}
