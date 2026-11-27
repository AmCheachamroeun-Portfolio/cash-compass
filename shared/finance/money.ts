import Big from 'big.js'
import type { CurrencyCode, Money } from '../types/domain'
import { numberLocale } from '../i18n'
import { CURRENCIES } from './constants'

export const decimal = (value: Big.BigSource): Big => new Big(value)

export function currencyDecimals(currency: CurrencyCode): number {
  return CURRENCIES.find((item) => item.code === currency)?.decimals ?? 2
}

/** Plain decimal notation, never exponential. */
export const toMoney = (value: Big): Money => value.toFixed()

export function roundMoney(value: Big.BigSource, currency: CurrencyCode): Money {
  return toMoney(new Big(value).round(currencyDecimals(currency), Big.roundHalfUp))
}

export function sumMoney(values: Big.BigSource[]): Money {
  return toMoney(values.reduce<Big>((total, value) => total.plus(value), new Big(0)))
}

export const subtractMoney = (a: Big.BigSource, b: Big.BigSource): Money =>
  toMoney(new Big(a).minus(b))

export const compareMoney = (a: Big.BigSource, b: Big.BigSource): -1 | 0 | 1 => new Big(a).cmp(b)

/** `part / whole` as a plain number, for percentages and chart geometry only. */
export function ratio(part: Big.BigSource, whole: Big.BigSource): number | null {
  const divisor = new Big(whole)
  return divisor.eq(0) ? null : Number(new Big(part).div(divisor).toFixed(6))
}

export function fitsCurrency(amount: Money, currency: CurrencyCode): boolean {
  return new Big(amount).round(currencyDecimals(currency), Big.roundDown).eq(amount)
}

const formatters = new Map<string, Intl.NumberFormat>()

export interface FormatOptions {
  signed?: boolean
  compact?: boolean
  /** `Intl` locale. It changes digits, separators and symbol placement, never the value. */
  locale?: string
}

export function formatMoney(
  amount: Money,
  currency: CurrencyCode,
  { signed = false, compact = false, locale = 'en-US' }: FormatOptions = {},
): string {
  const key = `${locale}:${currency}:${signed}:${compact}`
  let formatter = formatters.get(key)
  if (!formatter) {
    const decimals = currencyDecimals(currency)
    formatter = new Intl.NumberFormat(numberLocale(locale), {
      style: 'currency',
      currency,
      signDisplay: signed ? 'exceptZero' : 'auto',
      notation: compact ? 'compact' : 'standard',
      minimumFractionDigits: compact ? 0 : decimals,
      maximumFractionDigits: compact ? 1 : decimals,
    })
    formatters.set(key, formatter)
  }
  // Intl accepts decimal strings and formats them without a float round trip.
  const text = formatter.format(roundMoney(amount, currency) as unknown as number)
  // In Khmer, riel amounts carry the riel sign after the number.
  return locale.startsWith('km') && currency === 'KHR' ? `${text.replace(/KHR\s?/, '')}៛` : text
}
