import { z } from 'zod'
import {
  ACCOUNT_TYPES,
  COLOR_KEYS,
  CURRENCY_CODES,
  FREQUENCIES,
  ICON_KEYS,
  MAX_IMPORT_ROWS,
  MAX_NOTIFICATION_KEYS,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_KEY_PATTERN,
} from '../finance/constants'
import { isISODate } from '../finance/dates'
import type { AccountType } from '../types/domain'

const cleanNumber = (value: unknown) =>
  typeof value === 'number'
    ? String(value)
    : typeof value === 'string'
      ? value.replace(/[,\s]/g, '')
      : value

const decimalString = (pattern: RegExp, message: string) =>
  z.preprocess(cleanNumber, z.string({ error: message }).regex(pattern, message))

export const signedAmountSchema = decimalString(/^-?\d{1,13}(\.\d{1,4})?$/, 'Enter a valid amount')
export const nonNegativeAmountSchema = decimalString(
  /^\d{1,13}(\.\d{1,4})?$/,
  'Enter an amount of zero or more',
)
export const amountSchema = decimalString(/^\d{1,13}(\.\d{1,4})?$/, 'Enter an amount').refine(
  (value) => /[1-9]/.test(value),
  'Amount must be greater than zero',
)

export const dateSchema = z
  .string({ error: 'Choose a date' })
  .refine((v) => isISODate(v) && v >= '1970-01-01' && v <= '2100-12-31', 'Choose a valid date')

/** An empty form field means "not set". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? null : value), schema.nullable().default(null))

export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a month')
export const idSchema = z.uuid('Choose an option')
export const currencySchema = z.enum(CURRENCY_CODES, { error: 'Choose a currency' })
const colorSchema = z.enum(COLOR_KEYS)
const iconSchema = z.enum(ICON_KEYS)
const kindSchema = z.enum(['income', 'expense'])
const name = (label: string, max = 60) =>
  z
    .string({ error: `Enter ${label}` })
    .trim()
    .min(1, `Enter ${label}`)
    .max(max, `Keep this under ${max} characters`)
const notes = z.string().trim().max(1000, 'Keep notes under 1,000 characters').default('')

export const transactionSchema = z
  .object({
    type: z.enum(['income', 'expense', 'transfer']),
    accountId: z.uuid('Choose an account'),
    categoryId: z.uuid().nullable().default(null),
    amount: amountSchema,
    date: dateSchema,
    description: name('a description', 120),
    notes,
    toAccountId: z.uuid().nullable().default(null),
    toAmount: optional(amountSchema),
    receiptPath: z.string().max(600_000).nullable().default(null),
  })
  .superRefine((value, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message })
    if (value.type === 'transfer') {
      if (!value.toAccountId) issue('toAccountId', 'Choose a destination account')
      else if (value.toAccountId === value.accountId)
        issue('toAccountId', 'Choose two different accounts')
      if (value.categoryId) issue('categoryId', 'Transfers do not have a category')
    } else {
      if (!value.categoryId) issue('categoryId', 'Choose a category')
      if (value.toAccountId || value.toAmount)
        issue('toAccountId', 'Only transfers have a destination')
    }
  })

export const accountSchema = z.object({
  name: name('an account name'),
  type: z.enum(ACCOUNT_TYPES.map((t) => t.value) as [AccountType, ...AccountType[]]),
  currency: currencySchema,
  initialBalance: signedAmountSchema,
  icon: iconSchema,
  color: colorSchema.nullable().default(null),
})

export const categorySchema = z.object({
  name: name('a category name', 40),
  kind: kindSchema,
  icon: iconSchema,
  color: colorSchema,
})

export const budgetSchema = z.object({
  month: monthSchema,
  categoryId: z.uuid().nullable().default(null),
  amount: amountSchema,
  currency: currencySchema,
})

export const copyBudgetsSchema = z.object({ from: monthSchema, to: monthSchema })

export const goalSchema = z.object({
  name: name('a goal name'),
  targetAmount: amountSchema,
  initialAmount: nonNegativeAmountSchema,
  currency: currencySchema,
  targetDate: optional(dateSchema),
  icon: iconSchema,
  color: colorSchema,
})

export const contributionSchema = z.object({
  goalId: idSchema,
  kind: z.enum(['contribution', 'withdrawal']),
  amount: amountSchema,
  date: dateSchema,
  note: z.string().trim().max(200, 'Keep the note under 200 characters').default(''),
})

export const recurringSchema = z
  .object({
    name: name('a name', 120),
    type: kindSchema,
    amount: amountSchema,
    accountId: z.uuid('Choose an account'),
    categoryId: z.uuid('Choose a category'),
    frequency: z.enum(FREQUENCIES),
    interval: z.coerce
      .number({ error: 'Use a whole number' })
      .int('Use a whole number')
      .min(1, 'At least 1')
      .max(52, 'At most 52')
      .default(1),
    startDate: dateSchema,
    endDate: optional(dateSchema),
    status: z.enum(['active', 'paused']).default('active'),
    isSubscription: z.boolean().default(false),
    notes,
  })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, {
    path: ['endDate'],
    message: 'End date must be on or after the start date',
  })

export const rateSchema = z
  .object({
    base: currencySchema,
    quote: currencySchema,
    rate: decimalString(/^\d{1,13}(\.\d{1,10})?$/, 'Enter a valid rate').refine(
      (v) => /[1-9]/.test(String(v)),
      'Rate must be greater than zero',
    ),
    effectiveDate: optional(dateSchema),
  })
  .refine((v) => v.base !== v.quote, { path: ['quote'], message: 'Choose two currencies' })

const noticeKey = z.string().regex(NOTIFICATION_KEY_PATTERN, 'Unknown notification')
export const notificationReadSchema = z.object({
  keys: z.array(noticeKey).min(1).max(MAX_NOTIFICATION_KEYS),
  read: z.boolean(),
})
export const mutedNotificationsSchema = z.object({
  muted: z
    .array(z.enum(NOTIFICATION_CATEGORIES))
    .max(NOTIFICATION_CATEGORIES.length)
    .transform((list) => [...new Set(list)]),
})

export const profileSchema = z.object({ displayName: name('your name') })

export const preferencesSchema = z.object({
  currency: currencySchema,
  theme: z.enum(['system', 'light', 'dark']),
  dateFormat: z.enum(['medium', 'dmy', 'mdy', 'iso']),
  defaultMonthlyBudget: optional(amountSchema),
})

export const onboardingSchema = z.object({
  displayName: name('your name'),
  currency: currencySchema,
  account: accountSchema,
  monthlyBudget: optional(amountSchema),
  month: monthSchema,
})

export const importSchema = z.object({
  rows: z
    .array(transactionSchema)
    .min(1, 'Nothing to import')
    .max(MAX_IMPORT_ROWS, `Import at most ${MAX_IMPORT_ROWS} rows at a time`),
})

export const transactionQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  accountId: z.uuid().optional(),
  categoryId: z.uuid().optional(),
  type: z.enum(['income', 'expense', 'transfer']).optional(),
  minAmount: nonNegativeAmountSchema.optional(),
  maxAmount: nonNegativeAmountSchema.optional(),
  from: dateSchema.optional(),
  to: dateSchema.optional(),
  sort: z.enum(['date', 'amount']).default('date'),
  direction: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
})

export const ledgerQuerySchema = z.object({ from: dateSchema })
export const processRecurringSchema = z.object({ today: dateSchema })
export const archiveSchema = z.object({ archived: z.boolean() })
export const statusSchema = z.object({
  status: z.enum(['active', 'paused']),
  today: dateSchema,
})
export const deleteAccountSchema = z.object({
  confirmation: z.literal('DELETE', { error: 'Type DELETE to confirm' }),
  password: z.string().min(1, 'Enter your password').max(200, 'Use at most 200 characters'),
})

const email = z.email('Enter a valid email address')
const newPassword = z
  .string({ error: 'Enter a password' })
  .min(8, 'Use at least 8 characters')
  .max(72, 'Use at most 72 characters')
  .regex(/[A-Za-z]/, 'Include a letter')
  .regex(/\d/, 'Include a number')

export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password') })
export const registerSchema = z.object({
  displayName: name('your name'),
  email,
  password: newPassword,
})
export const forgotSchema = z.object({ email })
export const resetSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' })

export type TransactionInput = z.output<typeof transactionSchema>
export type AccountInput = z.output<typeof accountSchema>
export type CategoryInput = z.output<typeof categorySchema>
export type BudgetInput = z.output<typeof budgetSchema>
export type GoalInput = z.output<typeof goalSchema>
export type ContributionInput = z.output<typeof contributionSchema>
export type RecurringInput = z.output<typeof recurringSchema>
export type RateInput = z.output<typeof rateSchema>
export type ProfileInput = z.output<typeof profileSchema>
export type NotificationReadInput = z.output<typeof notificationReadSchema>
export type MutedNotificationsInput = z.output<typeof mutedNotificationsSchema>
export type PreferencesInput = z.output<typeof preferencesSchema>
export type OnboardingInput = z.output<typeof onboardingSchema>
