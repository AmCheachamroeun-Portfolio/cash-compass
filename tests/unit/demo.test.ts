import { beforeEach, describe, expect, it } from 'vitest'
import { createDemoRepository, DEMO_STORAGE_KEY } from '../../app/repositories/demo'
import * as engine from '#shared/demo/engine'
import { createDemoState } from '#shared/demo/seed'
import { budgetProgress } from '#shared/finance/budgets'
import { monthOf } from '#shared/finance/dates'
import { savedAmount } from '#shared/finance/savings'
import { transactionSchema } from '#shared/schemas'

const TODAY = '2026-11-27'

describe('demo data', () => {
  const state = createDemoState(TODAY)

  it('is deterministic for a given day', () => {
    expect(createDemoState(TODAY).transactions).toEqual(state.transactions)
  })

  it('has nothing dated in the future', () => {
    expect(state.transactions.every((t) => t.date <= TODAY)).toBe(true)
  })

  it('satisfies the same rules as real input', () => {
    const copy = structuredClone(state)
    for (const item of state.transactions) {
      expect(() =>
        engine.saveTransaction(copy, transactionSchema.parse(item), item.id),
      ).not.toThrow()
    }
  })

  it('keeps asset accounts and goals above zero', () => {
    const workspace = engine.toWorkspace(state)
    for (const account of workspace.accounts) {
      if (account.type !== 'credit_card')
        expect(Number(account.balance), account.name).toBeGreaterThan(0)
    }
    for (const goal of state.goals)
      expect(Number(savedAmount(goal, state.contributions))).toBeGreaterThanOrEqual(0)
  })

  it('shows budgets in more than one state', () => {
    const statuses = state.budgets
      .filter((b) => b.month === monthOf(TODAY))
      .map((b) => budgetProgress(b, state.transactions, state.accounts, state.rates).status)
    expect(new Set(statuses).size).toBeGreaterThan(1)
  })

  it('has no recurring payment waiting to be recorded', () => {
    expect(engine.processRecurring(structuredClone(state), TODAY)).toBe(0)
  })
})

describe('recurring processing', () => {
  it('records each occurrence exactly once, even if the schedule is rewound', () => {
    const state = createDemoState(TODAY)
    const later = '2027-02-01'
    const created = engine.processRecurring(state, later)
    expect(created).toBeGreaterThan(0)
    expect(engine.processRecurring(state, later)).toBe(0)

    // Simulates a stale schedule, as with two tabs racing.
    for (const rule of state.recurring) if (rule.status === 'active') rule.nextDate = rule.startDate
    engine.processRecurring(state, later)
    const keys = state.transactions
      .filter((t) => t.recurringId)
      .map((t) => `${t.recurringId}:${t.occurrenceDate}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('does not recreate an occurrence that was deleted', () => {
    const state = createDemoState(TODAY)
    engine.processRecurring(state, '2026-12-31')
    const last = state.transactions.at(-1)!
    engine.deleteTransaction(state, last.id)
    expect(engine.processRecurring(state, '2026-12-31')).toBe(0)
  })

  it('pauses schedules when their account is archived', () => {
    const state = createDemoState(TODAY)
    const accountId = state.recurring[0]!.accountId
    engine.setAccountArchived(state, accountId, true)
    expect(
      state.recurring.filter((r) => r.accountId === accountId).every((r) => r.status === 'paused'),
    ).toBe(true)
    expect(() => engine.setRecurringStatus(state, state.recurring[0]!.id, 'active', TODAY)).toThrow(
      /Restore/,
    )
  })
})

describe('demo repository', () => {
  let memory: Map<string, string>
  const storage = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => void memory.set(key, value),
    removeItem: (key: string) => void memory.delete(key),
  }
  beforeEach(() => (memory = new Map()))

  const sample = async () => {
    const repository = createDemoRepository(storage)
    const workspace = await repository.getWorkspace()
    const account = workspace.accounts.find((a) => a.currency === 'USD')!
    const category = workspace.categories.find((c) => c.kind === 'expense')!
    const input = transactionSchema.parse({
      type: 'expense',
      accountId: account.id,
      categoryId: category.id,
      amount: '12.34',
      date: '2026-11-01',
      description: 'Test entry',
    })
    return { repository, account, input }
  }
  const balance = async (repository: ReturnType<typeof createDemoRepository>, id: string) =>
    Number((await repository.getWorkspace()).accounts.find((a) => a.id === id)!.balance)

  it('creates, edits and deletes, updating balances and persisting', async () => {
    const { repository, account, input } = await sample()
    const before = await balance(repository, account.id)
    await repository.saveTransaction(input)
    expect(await balance(repository, account.id)).toBeCloseTo(before - 12.34)

    const reopened = createDemoRepository(storage)
    const [saved] = await reopened.exportTransactions({ search: 'Test entry' })
    expect(saved).toBeDefined()
    await reopened.saveTransaction({ ...input, amount: '2' }, saved!.id)
    expect(await balance(reopened, account.id)).toBeCloseTo(before - 2)
    await reopened.deleteTransaction(saved!.id)
    expect(await balance(reopened, account.id)).toBeCloseTo(before)
  })

  it('imports all rows or none', async () => {
    const { repository, input } = await sample()
    const count = (await repository.exportTransactions({})).length
    await expect(
      repository.importTransactions([
        input,
        { ...input, accountId: '00000000-0000-4000-8000-000000000999' },
      ]),
    ).rejects.toThrow()
    expect((await repository.exportTransactions({})).length).toBe(count)
  })

  it('filters and paginates', async () => {
    const { repository, account } = await sample()
    const page = await repository.listTransactions({
      accountId: account.id,
      sort: 'amount',
      direction: 'desc',
      page: 1,
      pageSize: 5,
    })
    expect(page.items).toHaveLength(5)
    expect(page.total).toBeGreaterThan(5)
    expect(Number(page.items[0]!.amount)).toBeGreaterThanOrEqual(Number(page.items[4]!.amount))
  })

  it('recovers from damaged storage and resets on request', async () => {
    memory.set(DEMO_STORAGE_KEY, '{broken')
    const { repository, input } = await sample()
    const count = (await repository.exportTransactions({})).length
    await repository.saveTransaction(input)
    repository.reset()
    expect((await repository.exportTransactions({})).length).toBe(count)
  })
})
