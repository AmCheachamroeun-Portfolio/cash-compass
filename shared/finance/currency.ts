import Big from 'big.js'
import type { CurrencyCode, ExchangeRate, Money } from '../types/domain'
import { roundMoney } from './money'

/**
 * Converts with a manually entered rate (either direction).
 * Returns `null` when no rate is available; amounts are never mixed silently.
 */
export function convert(
  amount: Big.BigSource,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRate[],
): Big | null {
  const value = new Big(amount)
  if (from === to) return value
  const direct = rates.find((r) => r.base === from && r.quote === to)
  if (direct) return value.times(direct.rate)
  const inverse = rates.find((r) => r.base === to && r.quote === from)
  if (inverse) return value.div(inverse.rate)
  return null
}

/** Accumulates amounts in one reporting currency and remembers what could not be included. */
export class Tally {
  private total = new Big(0)
  private readonly missingCurrencies = new Set<CurrencyCode>()

  constructor(
    readonly currency: CurrencyCode,
    private readonly rates: ExchangeRate[],
  ) {}

  add(amount: Big.BigSource, from: CurrencyCode): Big | null {
    const converted = convert(amount, from, this.currency, this.rates)
    if (converted === null) this.missingCurrencies.add(from)
    else this.total = this.total.plus(converted)
    return converted
  }

  get value(): Money {
    return roundMoney(this.total, this.currency)
  }

  get missing(): CurrencyCode[] {
    return [...this.missingCurrencies].sort()
  }
}

export const mergeMissing = (...lists: CurrencyCode[][]): CurrencyCode[] =>
  [...new Set(lists.flat())].sort()
