import Big from 'big.js'
import type { CurrencyCode, ExchangeRate, ISODate, Money } from '../types/domain'
import { roundMoney } from './money'

type Pair = Pick<ExchangeRate, 'base' | 'quote'>

/** The same key for both directions of a pair. */
export const pairKey = ({ base, quote }: Pair): string => [base, quote].sort().join('/')

/**
 * The rate that applies to a pair on a date, entered in either direction:
 * the latest one starting on or before that date, otherwise the opening rate
 * (the one without a start date). Rates that start later are never used.
 */
export function rateOn(
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRate[],
  on: ISODate,
): ExchangeRate | null {
  let opening: ExchangeRate | null = null
  let dated: ExchangeRate | null = null
  for (const rate of rates) {
    const matches =
      (rate.base === from && rate.quote === to) || (rate.base === to && rate.quote === from)
    if (!matches) continue
    if (rate.effectiveDate === null) opening = rate
    else if (
      rate.effectiveDate <= on &&
      (!dated || rate.effectiveDate > (dated.effectiveDate as ISODate))
    ) {
      dated = rate
    }
  }
  return dated ?? opening
}

/**
 * Converts with the manually entered rate that applies on `on`. Pass the date of the
 * money for history, or today for what something is worth now.
 * Returns `null` when no rate applies; amounts are never mixed silently.
 */
export function convert(
  amount: Big.BigSource,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRate[],
  on: ISODate,
): Big | null {
  const value = new Big(amount)
  if (from === to) return value
  const rate = rateOn(from, to, rates, on)
  if (!rate) return null
  return rate.base === from ? value.times(rate.rate) : value.div(rate.rate)
}

/** Accumulates amounts in one reporting currency and remembers what could not be included. */
export class Tally {
  private total = new Big(0)
  private readonly missingCurrencies = new Set<CurrencyCode>()

  constructor(
    readonly currency: CurrencyCode,
    private readonly rates: ExchangeRate[],
  ) {}

  /** `on` selects the exchange rate: see {@link convert}. */
  add(amount: Big.BigSource, from: CurrencyCode, on: ISODate): Big | null {
    const converted = convert(amount, from, this.currency, this.rates, on)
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
