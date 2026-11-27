import { describe, expect, it } from 'vitest'
import * as engine from '#shared/demo/engine'
import { createDemoState } from '#shared/demo/seed'
import { budgetProgress } from '#shared/finance/budgets'
import { convert, rateOn } from '#shared/finance/currency'
import { balanceHistory, netWorth, periodTotals, withBalances } from '#shared/finance/ledger'
import { rateSchema } from '#shared/schemas'
import type { ExchangeRate } from '#shared/types/domain'
import { account, budget, id, transaction } from './fixtures'

const rate = (n: number, effectiveDate: string | null, value: string): ExchangeRate => ({
  id: id(n),
  base: 'USD',
  quote: 'KHR',
  rate: value,
  effectiveDate,
})
const rates = [rate(1, null, '4000'), rate(2, '2026-03-01', '4100'), rate(3, '2026-06-01', '4200')]

const riel = account(1, { currency: 'KHR', initialBalance: '8400000' })
const reporting = { currency: 'USD' as const, rates }

describe('date-based exchange rates', () => {
  it('uses the latest rate that had started, otherwise the opening rate', () => {
    expect(rateOn('USD', 'KHR', rates, '2026-02-28')!.rate).toBe('4000')
    expect(rateOn('USD', 'KHR', rates, '2026-03-01')!.rate).toBe('4100')
    expect(rateOn('KHR', 'USD', rates, '2026-05-31')!.rate).toBe('4100')
    expect(rateOn('USD', 'KHR', rates, '2027-01-01')!.rate).toBe('4200')
  })

  it('never applies a rate to dates before it starts', () => {
    const dated = [rate(2, '2026-03-01', '4100')]
    expect(convert('4100', 'KHR', 'USD', dated, '2026-02-28')).toBeNull()
    expect(convert('4100', 'KHR', 'USD', dated, '2026-03-01')!.toString()).toBe('1')
  })

  it('converts each transaction at its own date', () => {
    const entries = [
      transaction({ accountId: riel.id, amount: '400000', date: '2026-02-10' }),
      transaction({ accountId: riel.id, amount: '410000', date: '2026-03-10' }),
    ]
    const range = { from: '2026-01-01', to: '2026-12-31' }
    expect(periodTotals(entries, [riel], range, reporting).expense).toBe('200')
  })

  it('leaves earlier results alone when a newer rate is added', () => {
    const entries = [transaction({ accountId: riel.id, amount: '410000', date: '2026-03-10' })]
    const march = budget({ amount: '150' })
    const before = budgetProgress(march, entries, [riel], rates).spent
    const after = budgetProgress(march, entries, [riel], [...rates, rate(4, '2026-09-01', '8200')])
    expect(after.spent).toBe(before)
    expect(before).toBe('100')
  })

  it('reports entries that predate every rate instead of using a later one', () => {
    const entries = [transaction({ accountId: riel.id, amount: '4100', date: '2026-01-10' })]
    const totals = periodTotals(
      entries,
      [riel],
      { from: '2026-01-01', to: '2026-12-31' },
      { currency: 'USD', rates: [rate(2, '2026-03-01', '4100')] },
    )
    expect(totals.expense).toBe('0')
    expect(totals.missing).toEqual(['KHR'])
  })

  it('separates what money is worth now from what it was worth then', () => {
    const accounts = withBalances([riel], [])
    expect(netWorth(accounts, reporting, '2026-02-01').net).toBe('2100')
    expect(netWorth(accounts, reporting, '2026-07-01').net).toBe('2000')
    const history = balanceHistory(
      accounts,
      [],
      { from: '2026-02-28', to: '2026-03-01' },
      reporting,
    )
    expect(history.map((p) => p.balance)).toEqual(['2100', '2048.78'])
  })

  it('omits history points it cannot convert rather than showing part of a total', () => {
    const accounts = withBalances([account(2, { initialBalance: '10' }), riel], [])
    const history = balanceHistory(
      accounts,
      [],
      { from: '2026-02-27', to: '2026-03-02' },
      { currency: 'USD', rates: [rate(2, '2026-03-01', '4200')] },
    )
    expect(history.map((p) => p.date)).toEqual(['2026-03-01', '2026-03-02'])
  })
})

describe('current and historical balances', () => {
  it('counts an archived account in history up to the day it was archived', () => {
    const accounts = withBalances(
      [account(1, { initialBalance: '50', archivedAt: '2026-03-03T12:00:00.000Z' })],
      [],
    )
    const history = balanceHistory(
      accounts,
      [],
      { from: '2026-03-02', to: '2026-03-03' },
      { currency: 'USD', rates: [] },
    )
    expect(history.map((p) => p.balance)).toEqual(['50', '0'])
    expect(netWorth(accounts, { currency: 'USD', rates: [] }, '2026-03-10').net).toBe('0')
  })

  it('counts a credit card that is in credit as money held', () => {
    const accounts = withBalances([account(1, { type: 'credit_card', initialBalance: '25' })], [])
    expect(netWorth(accounts, { currency: 'USD', rates: [] })).toMatchObject({
      assets: '25',
      liabilities: '0',
      net: '25',
    })
  })
})

describe('saving rates', () => {
  const input = (rateValue: string, effectiveDate = '') =>
    rateSchema.parse({ base: 'USD', quote: 'KHR', rate: rateValue, effectiveDate })

  it('keeps earlier dates and replaces only the same start date', () => {
    const state = createDemoState('2026-11-27')
    const count = state.rates.length
    engine.saveRate(state, input('4150', '2026-11-27'))
    engine.saveRate(state, input('4160', '2026-11-27'))
    expect(state.rates).toHaveLength(count + 1)
    expect(rateOn('USD', 'KHR', state.rates, '2026-11-27')!.rate).toBe('4160')
  })

  it('keeps one opening rate per pair, in either direction', () => {
    const state = createDemoState('2026-11-27')
    const count = state.rates.length
    engine.saveRate(
      state,
      rateSchema.parse({ base: 'KHR', quote: 'USD', rate: '0.00025', effectiveDate: '' }),
    )
    expect(state.rates).toHaveLength(count)
  })

  it('refuses to move a rate onto a date another one already has', () => {
    const state = createDemoState('2026-11-27')
    const [opening, dated] = state.rates
    expect(() => engine.saveRate(state, input('4000', dated!.effectiveDate!), opening!.id)).toThrow(
      /already starts/,
    )
  })

  it('reads demo data saved before rates had dates', () => {
    const state = createDemoState('2026-11-27')
    const old = {
      ...state,
      rates: [{ id: id(1), base: 'USD', quote: 'KHR', rate: '4100' }],
    } as unknown as engine.DemoState
    expect(engine.upgradeDemoState(old).rates[0]!.effectiveDate).toBeNull()
  })
})
