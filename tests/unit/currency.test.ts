import { describe, expect, it } from 'vitest'
import { Tally, convert } from '#shared/finance/currency'
import { netWorth, withBalances } from '#shared/finance/ledger'
import { formatMoney, roundMoney } from '#shared/finance/money'
import type { ExchangeRate } from '#shared/types/domain'
import { account, id } from './fixtures'

const rate = (n: number, patch: Partial<ExchangeRate> = {}): ExchangeRate => ({
  id: id(n),
  base: 'USD',
  quote: 'KHR',
  rate: '4100',
  effectiveDate: null,
  ...patch,
})
const rates = [rate(1)]
const on = '2026-03-15'

describe('currency conversion', () => {
  it('converts in both directions from one rate', () => {
    expect(convert('2', 'USD', 'KHR', rates, on)!.toString()).toBe('8200')
    expect(convert('8200', 'KHR', 'USD', rates, on)!.toString()).toBe('2')
    expect(convert('5', 'EUR', 'EUR', [], on)!.toString()).toBe('5')
  })

  it('returns nothing when there is no rate, never assuming one to one', () => {
    expect(convert('5', 'EUR', 'USD', rates, on)).toBeNull()
  })

  it('does not chain rates through a third currency', () => {
    const chain = [...rates, rate(2, { quote: 'THB', rate: '35' })]
    expect(convert('1', 'KHR', 'THB', chain, on)).toBeNull()
  })

  it('excludes unconvertible amounts and says which', () => {
    const tally = new Tally('USD', rates)
    tally.add('10', 'USD', on)
    tally.add('41000', 'KHR', on)
    tally.add('99', 'EUR', on)
    expect(tally.value).toBe('20')
    expect(tally.missing).toEqual(['EUR'])
    const accounts = [
      account(1, { initialBalance: '5' }),
      account(2, { currency: 'EUR', initialBalance: '5' }),
    ]
    expect(netWorth(withBalances(accounts, []), { currency: 'USD', rates }).missing).toEqual([
      'EUR',
    ])
  })

  it('rounds half up to the currency precision', () => {
    expect(roundMoney('1.005', 'USD')).toBe('1.01')
    expect(roundMoney('1234.5', 'KHR')).toBe('1235')
  })

  it('formats large amounts without losing cents', () => {
    expect(formatMoney('9999999999999.99', 'USD')).toBe('$9,999,999,999,999.99')
    expect(formatMoney('1500', 'JPY')).toBe('¥1,500')
  })

  it('writes Khmer amounts the same way whatever locale data the browser has', () => {
    const km = { locale: 'km-KH' }
    expect(formatMoney('1234.5', 'USD', km)).toBe('$1,234.50')
    expect(formatMoney('16000', 'KHR', km)).toBe('16,000៛')
    expect(formatMoney('-16000', 'KHR', km)).toBe('-16,000៛')
    expect(formatMoney('16000', 'KHR', { ...km, signed: true })).toBe('+16,000៛')
    // English keeps the currency code.
    expect(formatMoney('16000', 'KHR')).toBe('KHR\u00a016,000')
  })
})
