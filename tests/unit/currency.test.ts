import { describe, expect, it } from 'vitest'
import { Tally, convert } from '#shared/finance/currency'
import { netWorth, withBalances } from '#shared/finance/ledger'
import { formatMoney, roundMoney } from '#shared/finance/money'
import { account, id } from './fixtures'

const rates = [{ id: id(1), base: 'USD' as const, quote: 'KHR' as const, rate: '4100' }]

describe('currency conversion', () => {
  it('converts in both directions from one rate', () => {
    expect(convert('2', 'USD', 'KHR', rates)!.toString()).toBe('8200')
    expect(convert('8200', 'KHR', 'USD', rates)!.toString()).toBe('2')
    expect(convert('5', 'EUR', 'EUR', [])!.toString()).toBe('5')
  })

  it('returns nothing when there is no rate, never assuming one to one', () => {
    expect(convert('5', 'EUR', 'USD', rates)).toBeNull()
  })

  it('does not chain rates through a third currency', () => {
    const chain = [...rates, { id: id(2), base: 'USD' as const, quote: 'THB' as const, rate: '35' }]
    expect(convert('1', 'KHR', 'THB', chain)).toBeNull()
  })

  it('excludes unconvertible amounts and says which', () => {
    const tally = new Tally('USD', rates)
    tally.add('10', 'USD')
    tally.add('41000', 'KHR')
    tally.add('99', 'EUR')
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
})
