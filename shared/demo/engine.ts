import type {
  AccountInput,
  BudgetInput,
  CategoryInput,
  ContributionInput,
  GoalInput,
  MutedNotificationsInput,
  NotificationReadInput,
  PreferencesInput,
  ProfileInput,
  RateInput,
  RecurringInput,
  TransactionInput,
} from '../schemas'
import type {
  Account,
  Budget,
  Category,
  Contribution,
  ExchangeRate,
  ISODate,
  NotificationSettings,
  Preferences,
  Profile,
  RecurringRule,
  SavingsGoal,
  Transaction,
  Workspace,
} from '../types/domain'
import { pairKey } from '../finance/currency'
import { todayISO } from '../finance/dates'
import { DomainError } from '../finance/errors'
import { withBalances } from '../finance/ledger'
import { dueOccurrences, nextDateOnResume, nextDateOnSave } from '../finance/recurring'
import { assertPrecision, checkAccount, checkRecurring, checkTransaction } from '../finance/rules'
import { assertWithdrawalAllowed, savedAmount } from '../finance/savings'
import { compareMoney } from '../finance/money'

/** The demo workspace. It lives only in the visitor's browser. */
export interface DemoState {
  version: 1
  profile: Profile
  preferences: Preferences
  accounts: Account[]
  categories: Category[]
  transactions: Transaction[]
  budgets: Budget[]
  goals: SavingsGoal[]
  contributions: Contribution[]
  recurring: RecurringRule[]
  rates: ExchangeRate[]
  notifications: NotificationSettings
}

const newId = (): string => crypto.randomUUID()
const timestamp = (): string => new Date().toISOString()
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function find<T extends { id: string }>(items: T[], id: string, label: string): T {
  const item = items.find((entry) => entry.id === id)
  if (!item) throw new DomainError(`That ${label} could not be found.`, 404)
  return item
}

function upsert<T extends { id: string }>(items: T[], item: T): T {
  const index = items.findIndex((entry) => entry.id === item.id)
  if (index === -1) items.push(item)
  else items[index] = item
  return item
}

const remove = <T extends { id: string }>(items: T[], id: string): T[] =>
  items.filter((item) => item.id !== id)

/** Fills in anything added since a browser's saved copy of the demo was created. */
export function upgradeDemoState(saved: DemoState): DemoState {
  return {
    ...saved,
    rates: saved.rates.map((rate) => ({ ...rate, effectiveDate: rate.effectiveDate ?? null })),
    notifications: saved.notifications ?? { read: [], muted: [] },
  }
}

export function toWorkspace(state: DemoState): Workspace {
  const { transactions, accounts, version: _version, ...rest } = state
  return structuredClone({ ...rest, accounts: withBalances(accounts, transactions) })
}

// Transactions

export function saveTransaction(state: DemoState, input: TransactionInput, id?: string) {
  const existing = id ? find(state.transactions, id, 'transaction') : null
  const kept = existing
    ? [existing.accountId, ...(existing.toAccountId ? [existing.toAccountId] : [])]
    : []
  const checked = checkTransaction(input, state.accounts, state.categories, kept)
  return upsert(state.transactions, {
    ...checked,
    id: existing?.id ?? newId(),
    recurringId: existing?.recurringId ?? null,
    occurrenceDate: existing?.occurrenceDate ?? null,
    createdAt: existing?.createdAt ?? timestamp(),
  })
}

export function deleteTransaction(state: DemoState, id: string): void {
  find(state.transactions, id, 'transaction')
  state.transactions = remove(state.transactions, id)
}

/** All rows are applied, or the caller discards the draft state. */
export function importTransactions(state: DemoState, rows: TransactionInput[]): number {
  rows.forEach((row) => saveTransaction(state, row))
  return rows.length
}

// Accounts

const accountInUse = (state: DemoState, id: string) =>
  state.transactions.some((t) => t.accountId === id || t.toAccountId === id)

export function saveAccount(state: DemoState, input: AccountInput, id?: string): Account {
  checkAccount(input)
  const existing = id ? find(state.accounts, id, 'account') : null
  if (state.accounts.some((a) => a.id !== id && sameName(a.name, input.name))) {
    throw new DomainError('You already have an account with this name.', 409)
  }
  if (existing && existing.currency !== input.currency && accountInUse(state, existing.id)) {
    throw new DomainError('The currency cannot change once an account has transactions.')
  }
  return upsert(state.accounts, {
    ...input,
    id: existing?.id ?? newId(),
    archivedAt: existing?.archivedAt ?? null,
  })
}

export function setAccountArchived(state: DemoState, id: string, archived: boolean): void {
  const account = find(state.accounts, id, 'account')
  account.archivedAt = archived ? timestamp() : null
  if (archived) {
    state.recurring.filter((r) => r.accountId === id).forEach((r) => (r.status = 'paused'))
  }
}

export function deleteAccount(state: DemoState, id: string): void {
  find(state.accounts, id, 'account')
  if (accountInUse(state, id) || state.recurring.some((r) => r.accountId === id)) {
    throw new DomainError('This account has history. Archive it instead of deleting it.', 409)
  }
  state.accounts = remove(state.accounts, id)
}

// Categories

export function saveCategory(state: DemoState, input: CategoryInput, id?: string): Category {
  const existing = id ? find(state.categories, id, 'category') : null
  if (existing && existing.kind !== input.kind) {
    throw new DomainError('A category cannot switch between income and expense.')
  }
  const clash = state.categories.some(
    (c) => c.id !== id && !c.archivedAt && c.kind === input.kind && sameName(c.name, input.name),
  )
  if (clash) throw new DomainError('You already have a category with this name.', 409)
  return upsert(state.categories, {
    ...input,
    id: existing?.id ?? newId(),
    isDefault: existing?.isDefault ?? false,
    archivedAt: existing?.archivedAt ?? null,
  })
}

export function setCategoryArchived(state: DemoState, id: string, archived: boolean): void {
  const category = find(state.categories, id, 'category')
  if (!archived) {
    const clash = state.categories.some(
      (c) =>
        c.id !== id && !c.archivedAt && c.kind === category.kind && sameName(c.name, category.name),
    )
    if (clash) throw new DomainError('An active category already uses this name.', 409)
  }
  category.archivedAt = archived ? timestamp() : null
}

// Budgets

export function saveBudget(state: DemoState, input: BudgetInput): Budget {
  assertPrecision(input.amount, input.currency)
  if (input.categoryId && find(state.categories, input.categoryId, 'category').kind !== 'expense') {
    throw new DomainError('Budgets apply to expense categories.')
  }
  const existing = state.budgets.find(
    (b) => b.month === input.month && b.categoryId === input.categoryId,
  )
  return upsert(state.budgets, { ...input, id: existing?.id ?? newId() })
}

export function deleteBudget(state: DemoState, id: string): void {
  find(state.budgets, id, 'budget')
  state.budgets = remove(state.budgets, id)
}

/** Copies budgets into a month without overwriting any already set there. */
export function copyBudgets(state: DemoState, from: string, to: string): number {
  const archived = new Set(state.categories.filter((c) => c.archivedAt).map((c) => c.id))
  const taken = new Set(state.budgets.filter((b) => b.month === to).map((b) => b.categoryId))
  const copies = state.budgets
    .filter((b) => b.month === from && !taken.has(b.categoryId))
    .filter((b) => !b.categoryId || !archived.has(b.categoryId))
    .map((b) => ({ ...b, id: newId(), month: to }))
  state.budgets.push(...copies)
  return copies.length
}

// Savings goals

const assertNotOverdrawn = (goal: SavingsGoal, contributions: Contribution[]) => {
  if (compareMoney(savedAmount(goal, contributions), '0') < 0) {
    throw new DomainError('This change would leave the goal with less than nothing saved.')
  }
}

export function saveGoal(state: DemoState, input: GoalInput, id?: string): SavingsGoal {
  assertPrecision(input.targetAmount, input.currency)
  assertPrecision(input.initialAmount, input.currency)
  const existing = id ? find(state.goals, id, 'goal') : null
  if (
    existing &&
    existing.currency !== input.currency &&
    state.contributions.some((c) => c.goalId === existing.id)
  ) {
    throw new DomainError('The currency cannot change once a goal has contributions.')
  }
  const goal = {
    ...input,
    id: existing?.id ?? newId(),
    createdAt: existing?.createdAt ?? timestamp(),
  }
  assertNotOverdrawn(goal, state.contributions)
  return upsert(state.goals, goal)
}

export function deleteGoal(state: DemoState, id: string): void {
  find(state.goals, id, 'goal')
  state.goals = remove(state.goals, id)
  state.contributions = state.contributions.filter((c) => c.goalId !== id)
}

export function addContribution(state: DemoState, input: ContributionInput): Contribution {
  const goal = find(state.goals, input.goalId, 'goal')
  assertPrecision(input.amount, goal.currency)
  if (input.kind === 'withdrawal') {
    assertWithdrawalAllowed(savedAmount(goal, state.contributions), input.amount)
  }
  return upsert(state.contributions, { ...input, id: newId() })
}

export function deleteContribution(state: DemoState, id: string): void {
  const item = find(state.contributions, id, 'contribution')
  const rest = remove(state.contributions, id)
  assertNotOverdrawn(find(state.goals, item.goalId, 'goal'), rest)
  state.contributions = rest
}

// Recurring

const lastRecorded = (state: DemoState, ruleId: string): ISODate | null =>
  state.transactions
    .filter((t) => t.recurringId === ruleId && t.occurrenceDate)
    .map((t) => t.occurrenceDate!)
    .sort()
    .at(-1) ?? null

export function saveRecurring(
  state: DemoState,
  input: RecurringInput,
  id?: string,
  today: ISODate = todayISO(),
) {
  checkRecurring(input, state.accounts, state.categories)
  const existing = id ? find(state.recurring, id, 'schedule') : null
  const recorded = existing && lastRecorded(state, existing.id)
  const nextDate = nextDateOnSave(input, existing, recorded, today)
  return upsert(state.recurring, { ...input, id: existing?.id ?? newId(), nextDate })
}

export function setRecurringStatus(
  state: DemoState,
  id: string,
  status: RecurringRule['status'],
  today: ISODate,
): void {
  const rule = find(state.recurring, id, 'schedule')
  if (status === 'active' && rule.status === 'paused') {
    if (find(state.accounts, rule.accountId, 'account').archivedAt) {
      throw new DomainError('Restore the account before resuming this schedule.')
    }
    rule.nextDate = nextDateOnResume(rule, lastRecorded(state, id), today)
  }
  rule.status = status
}

export function deleteRecurring(state: DemoState, id: string): void {
  find(state.recurring, id, 'schedule')
  state.recurring = remove(state.recurring, id)
  state.transactions.filter((t) => t.recurringId === id).forEach((t) => (t.recurringId = null))
}

/** Safe to run any number of times: each occurrence is recorded at most once. */
export function processRecurring(state: DemoState, today: ISODate): number {
  const recorded = new Set(
    state.transactions
      .filter((t) => t.recurringId)
      .map((t) => `${t.recurringId}:${t.occurrenceDate}`),
  )
  let created = 0
  for (const rule of state.recurring) {
    if (state.accounts.find((a) => a.id === rule.accountId)?.archivedAt) continue
    const { dates, nextDate } = dueOccurrences(rule, today)
    for (const date of dates) {
      if (recorded.has(`${rule.id}:${date}`)) continue
      state.transactions.push({
        id: newId(),
        type: rule.type,
        accountId: rule.accountId,
        categoryId: rule.categoryId,
        amount: rule.amount,
        date,
        description: rule.name,
        notes: rule.notes,
        toAccountId: null,
        toAmount: null,
        receiptPath: null,
        recurringId: rule.id,
        occurrenceDate: date,
        createdAt: timestamp(),
      })
      created += 1
    }
    rule.nextDate = nextDate
  }
  return created
}

// Rates, profile, preferences

/**
 * A pair has at most one rate per start date. Without an id, saving the same pair and
 * date again replaces it; other dates are kept, so earlier results do not change.
 */
export function saveRate(state: DemoState, input: RateInput, id?: string): ExchangeRate {
  if (id) find(state.rates, id, 'rate')
  const clash = state.rates.find(
    (r) => r.id !== id && pairKey(r) === pairKey(input) && r.effectiveDate === input.effectiveDate,
  )
  if (id && clash) {
    throw new DomainError('A rate for this pair already starts on that date.', 409)
  }
  return upsert(state.rates, { ...input, id: id ?? clash?.id ?? newId() })
}

export function deleteRate(state: DemoState, id: string): void {
  find(state.rates, id, 'rate')
  state.rates = remove(state.rates, id)
}

export function setNotificationsRead(
  state: DemoState,
  { keys, read }: NotificationReadInput,
): void {
  const current = new Set(state.notifications.read)
  for (const key of keys) {
    if (read) current.add(key)
    else current.delete(key)
  }
  state.notifications.read = [...current]
}

export function setMutedNotifications(state: DemoState, { muted }: MutedNotificationsInput): void {
  state.notifications.muted = [...muted]
}

export function updateProfile(state: DemoState, input: ProfileInput): void {
  state.profile.displayName = input.displayName
}

export function updatePreferences(state: DemoState, input: PreferencesInput): void {
  state.preferences = { ...input }
}
