import { createClient } from '@supabase/supabase-js'
import { DomainError } from '#shared/finance/errors'
import { assertPrecision, checkAccount } from '#shared/finance/rules'
import type { OnboardingInput, PreferencesInput, ProfileInput, RateInput } from '#shared/schemas'
import type { ApiContext } from '../utils/api'
import { affected, unwrap } from '../utils/db'
import { removeAllReceipts } from './receipts'

/** One rate per pair and start date: earlier dated rates are never overwritten by a new date. */
export async function saveRate({ db }: ApiContext, input: RateInput, id?: string) {
  const { base, quote, rate, effectiveDate } = input
  const row = { base, quote, rate, effective_date: effectiveDate }
  const messages = { duplicate: 'A rate for this pair already starts on that date.' }
  const table = db.from('exchange_rates')
  if (id) return affected(table.update(row).eq('id', id).select('id'), messages)

  const pair = db
    .from('exchange_rates')
    .select('id')
    .or(`and(base.eq.${base},quote.eq.${quote}),and(base.eq.${quote},quote.eq.${base})`)
  const [existing] = await unwrap(
    effectiveDate ? pair.eq('effective_date', effectiveDate) : pair.is('effective_date', null),
  )
  if (existing) await affected(table.update(row).eq('id', existing.id).select('id'), messages)
  else await unwrap(table.insert(row), messages)
}

export const deleteRate = ({ db }: ApiContext, id: string) =>
  affected(db.from('exchange_rates').delete().eq('id', id).select('id'))

export const updateProfile = ({ db, userId }: ApiContext, input: ProfileInput) =>
  affected(
    db.from('profiles').update({ display_name: input.displayName }).eq('id', userId).select('id'),
  )

export async function updatePreferences({ db, userId }: ApiContext, input: PreferencesInput) {
  if (input.defaultMonthlyBudget) assertPrecision(input.defaultMonthlyBudget, input.currency)
  await unwrap(
    db.from('user_preferences').upsert({
      user_id: userId,
      currency: input.currency,
      theme: input.theme,
      date_format: input.dateFormat,
      default_monthly_budget: input.defaultMonthlyBudget,
    }),
  )
}

export async function completeOnboarding({ db }: ApiContext, input: OnboardingInput) {
  checkAccount(input.account)
  if (input.monthlyBudget) assertPrecision(input.monthlyBudget, input.currency)
  await unwrap(db.rpc('complete_onboarding', { p_data: input }), {
    duplicate: 'Setup is already complete.',
  })
}

/** Requires the password again, then removes receipts and the sign-in record. */
export async function deleteOwnAccount(context: ApiContext, password: string) {
  const { url, key } = useRuntimeConfig(context.event).public.supabase
  const verifier = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { error } = await verifier.auth.signInWithPassword({ email: context.email, password })
  if (error) throw new DomainError('That password is not correct.', 403)
  await removeAllReceipts(context)
  await unwrap(context.db.rpc('delete_own_account'))
  // Clears the session cookies; the server-side session is already gone.
  await context.db.auth.signOut({ scope: 'local' }).catch(() => undefined)
}
