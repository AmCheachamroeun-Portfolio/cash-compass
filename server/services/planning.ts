// Accounts, categories, budgets and savings goals.
import type {
  AccountInput,
  BudgetInput,
  CategoryInput,
  ContributionInput,
  GoalInput,
} from '#shared/schemas'
import { DomainError } from '#shared/finance/errors'
import { assertPrecision, checkAccount } from '#shared/finance/rules'
import { assertWithdrawalAllowed, savedAmount } from '#shared/finance/savings'
import type { ApiContext } from '../utils/api'
import { affected, unwrap } from '../utils/db'
import { COLUMNS, toContribution, toGoal, type Row } from './mappers'

const accountMessages = {
  duplicate: 'You already have an account with this name.',
  reference: 'This account has history. Archive it instead of deleting it.',
}

export async function saveAccount({ db }: ApiContext, input: AccountInput, id?: string) {
  checkAccount(input)
  const row = {
    name: input.name,
    type: input.type,
    currency: input.currency,
    initial_balance: input.initialBalance,
    icon: input.icon,
    color: input.color,
  }
  if (id) {
    await affected(db.from('accounts').update(row).eq('id', id).select('id'), accountMessages)
  } else {
    await unwrap(db.from('accounts').insert(row), accountMessages)
  }
}

export async function setAccountArchived({ db }: ApiContext, id: string, archived: boolean) {
  await affected(
    db
      .from('accounts')
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq('id', id)
      .select('id'),
  )
  if (archived) {
    await unwrap(
      db.from('recurring_transactions').update({ status: 'paused' }).eq('account_id', id),
    )
  }
}

export const deleteAccount = ({ db }: ApiContext, id: string) =>
  affected(db.from('accounts').delete().eq('id', id).select('id'), accountMessages)

const categoryMessages = { duplicate: 'You already have a category with this name.' }

export async function saveCategory({ db }: ApiContext, input: CategoryInput, id?: string) {
  if (id) {
    // Kind is fixed after creation, so it is matched rather than updated.
    const { kind, ...changes } = input
    await affected(
      db.from('categories').update(changes).eq('id', id).eq('kind', kind).select('id'),
      categoryMessages,
    )
  } else {
    await unwrap(db.from('categories').insert(input), categoryMessages)
  }
}

export const setCategoryArchived = ({ db }: ApiContext, id: string, archived: boolean) =>
  affected(
    db
      .from('categories')
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq('id', id)
      .select('id'),
    { duplicate: 'An active category already uses this name.' },
  )

export async function saveBudget({ db, userId }: ApiContext, input: BudgetInput) {
  assertPrecision(input.amount, input.currency)
  await unwrap(
    db.from('budgets').upsert(
      {
        user_id: userId,
        month: `${input.month}-01`,
        category_id: input.categoryId,
        amount: input.amount,
        currency: input.currency,
      },
      { onConflict: 'user_id,month,category_id' },
    ),
    { reference: 'Budgets apply to your expense categories.' },
  )
}

export const deleteBudget = ({ db }: ApiContext, id: string) =>
  affected(db.from('budgets').delete().eq('id', id).select('id'))

export const copyBudgets = ({ db }: ApiContext, from: string, to: string) =>
  unwrap(db.rpc('copy_budgets', { p_from: `${from}-01`, p_to: `${to}-01` }))

export async function saveGoal({ db }: ApiContext, input: GoalInput, id?: string) {
  assertPrecision(input.targetAmount, input.currency)
  assertPrecision(input.initialAmount, input.currency)
  const row = {
    name: input.name,
    target_amount: input.targetAmount,
    initial_amount: input.initialAmount,
    currency: input.currency,
    target_date: input.targetDate,
    icon: input.icon,
    color: input.color,
  }
  if (id) await affected(db.from('savings_goals').update(row).eq('id', id).select('id'))
  else await unwrap(db.from('savings_goals').insert(row))
}

export const deleteGoal = ({ db }: ApiContext, id: string) =>
  affected(db.from('savings_goals').delete().eq('id', id).select('id'))

export async function addContribution({ db }: ApiContext, input: ContributionInput) {
  const goalRow = await unwrap(
    db.from('savings_goals').select(COLUMNS.goals).eq('id', input.goalId).maybeSingle(),
  ).catch(() => null)
  if (!goalRow) throw new DomainError('That goal could not be found.', 404)
  const goal = toGoal(goalRow as unknown as Row)
  assertPrecision(input.amount, goal.currency)
  if (input.kind === 'withdrawal') {
    const rows = await unwrap(
      db.from('savings_contributions').select(COLUMNS.contributions).eq('goal_id', goal.id),
    )
    assertWithdrawalAllowed(
      savedAmount(goal, (rows as unknown as Row[]).map(toContribution)),
      input.amount,
    )
  }
  await unwrap(
    db.from('savings_contributions').insert({
      goal_id: input.goalId,
      kind: input.kind,
      amount: input.amount,
      date: input.date,
      note: input.note,
    }),
  )
}

export const deleteContribution = ({ db }: ApiContext, id: string) =>
  affected(db.from('savings_contributions').delete().eq('id', id).select('id'))
