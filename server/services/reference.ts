import type { Workspace } from '#shared/types/domain'
import { DomainError } from '#shared/finance/errors'
import type { ApiContext } from '../utils/api'
import { fetchAll, unwrap } from '../utils/db'
import {
  COLUMNS,
  toAccount,
  toBudget,
  toCategory,
  toContribution,
  toGoal,
  toRate,
  toRecurring,
  trimDecimal,
  type Row,
} from './mappers'

export const listAccounts = async ({ db }: ApiContext) =>
  (await unwrap(db.from('accounts').select(COLUMNS.accounts).order('created_at').order('id'))).map(
    (r) => toAccount(r as unknown as Row),
  )

export const listCategories = async ({ db }: ApiContext) =>
  (
    await unwrap(db.from('categories').select(COLUMNS.categories).order('created_at').order('name'))
  ).map((r) => toCategory(r as unknown as Row))

export async function loadWorkspace(context: ApiContext): Promise<Workspace> {
  const { db, userId, email } = context
  const rows = (items: unknown[]) => items as Row[]

  const [
    profile,
    preferences,
    accounts,
    balances,
    categories,
    budgets,
    goals,
    contributions,
    recurring,
    rates,
    reads,
  ] = await Promise.all([
    unwrap(
      db.from('profiles').select('id,display_name,onboarded_at').eq('id', userId).maybeSingle(),
    ).catch(() => null),
    unwrap(
      db
        .from('user_preferences')
        .select('currency,theme,date_format,default_monthly_budget::text,muted_notifications')
        .eq('user_id', userId)
        .maybeSingle(),
    ),
    listAccounts(context),
    unwrap(db.from('account_balances').select('account_id,balance')),
    listCategories(context),
    fetchAll((a, b) =>
      db.from('budgets').select(COLUMNS.budgets).order('month').order('id').range(a, b),
    ),
    unwrap(db.from('savings_goals').select(COLUMNS.goals).order('created_at')),
    fetchAll((a, b) =>
      db
        .from('savings_contributions')
        .select(COLUMNS.contributions)
        .order('date')
        .order('id')
        .range(a, b),
    ),
    unwrap(db.from('recurring_transactions').select(COLUMNS.recurring).order('name')),
    unwrap(
      db
        .from('exchange_rates')
        .select(COLUMNS.rates)
        .order('base')
        .order('effective_date', { nullsFirst: true }),
    ),
    fetchAll((a, b) => db.from('notification_reads').select('key').order('key').range(a, b)),
  ])

  if (!profile) {
    throw new DomainError(
      'Your profile is missing. Check that the database migrations have run.',
      409,
    )
  }
  const prefs = (preferences ?? {}) as Row
  const balanceById = new Map(balances.map((b) => [b.account_id, trimDecimal(b.balance)]))

  return {
    profile: {
      id: profile.id,
      displayName: profile.display_name,
      email,
      onboardedAt: profile.onboarded_at,
    },
    preferences: {
      currency: (prefs.currency ?? 'USD') as Workspace['preferences']['currency'],
      theme: (prefs.theme ?? 'system') as Workspace['preferences']['theme'],
      dateFormat: (prefs.date_format ?? 'medium') as Workspace['preferences']['dateFormat'],
      defaultMonthlyBudget: prefs.default_monthly_budget
        ? trimDecimal(prefs.default_monthly_budget)
        : null,
    },
    accounts: accounts.map((a) => ({ ...a, balance: balanceById.get(a.id) ?? a.initialBalance })),
    categories,
    budgets: rows(budgets).map(toBudget),
    goals: rows(goals).map(toGoal),
    contributions: rows(contributions).map(toContribution),
    recurring: rows(recurring).map(toRecurring),
    rates: rows(rates).map(toRate),
    notifications: {
      read: reads.map((r) => r.key),
      muted: (prefs.muted_notifications ?? []) as Workspace['notifications']['muted'],
    },
  }
}
