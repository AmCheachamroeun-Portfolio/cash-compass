import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  endOfMonth,
  endOfYear,
  format,
  isValid,
  parseISO,
  startOfMonth,
  startOfYear,
  subMonths,
  type Locale,
} from 'date-fns'
import { enUS } from 'date-fns/locale/en-US'
import { km } from 'date-fns/locale/km'
import type { Language } from '../i18n'
import type { DateFormat, DateRange, ISODate } from '../types/domain'
import { DATE_FORMATS } from './constants'

export const toISODate = (date: Date): ISODate => format(date, 'yyyy-MM-dd')
export const todayISO = (): ISODate => toISODate(new Date())
export const parseDate = (date: ISODate): Date => parseISO(date)
export const monthOf = (date: ISODate): string => date.slice(0, 7)
export const shiftDays = (date: ISODate, days: number): ISODate =>
  toISODate(addDays(parseDate(date), days))
export const shiftMonth = (month: string, by: number): string =>
  monthOf(toISODate(addMonths(parseDate(`${month}-01`), by)))
export const daysBetween = (from: ISODate, to: ISODate): number =>
  differenceInCalendarDays(parseDate(to), parseDate(from))
export const inRange = (date: ISODate, range: DateRange): boolean =>
  date >= range.from && date <= range.to

export function isISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = parseISO(value)
  return isValid(parsed) && toISODate(parsed) === value
}

export function monthRange(month: string): DateRange {
  const start = parseDate(`${month}-01`)
  return { from: toISODate(start), to: toISODate(endOfMonth(start)) }
}

/** Every month touched by the range, oldest first. */
export function monthsInRange({ from, to }: DateRange): string[] {
  const months: string[] = []
  for (let m = monthOf(from); m <= monthOf(to); m = shiftMonth(m, 1)) months.push(m)
  return months
}

export const PERIOD_PRESETS = [
  { value: 'this-month', label: 'This month' },
  { value: 'last-month', label: 'Last month' },
  { value: 'last-3-months', label: 'Last 3 months' },
  { value: 'this-year', label: 'This year' },
  { value: 'custom', label: 'Custom range' },
] as const

export type PeriodPreset = (typeof PERIOD_PRESETS)[number]['value']

export function presetRange(
  preset: Exclude<PeriodPreset, 'custom'>,
  today: ISODate = todayISO(),
): DateRange {
  const now = parseDate(today)
  const range = (from: Date, to: Date) => ({ from: toISODate(from), to: toISODate(to) })
  switch (preset) {
    case 'this-month':
      return range(startOfMonth(now), endOfMonth(now))
    case 'last-month':
      return range(startOfMonth(subMonths(now, 1)), endOfMonth(subMonths(now, 1)))
    case 'last-3-months':
      return range(startOfMonth(subMonths(now, 2)), endOfMonth(now))
    case 'this-year':
      return range(startOfYear(now), endOfYear(now))
  }
}

/**
 * The comparable period before `range`. A period still in progress is compared with
 * the same number of elapsed days, so a half-finished month is not set against a full one.
 */
export function previousRange(range: DateRange, today: ISODate = todayISO()): DateRange {
  const from = parseDate(range.from)
  const to = parseDate(range.to)
  const wholeMonths = from.getDate() === 1 && toISODate(endOfMonth(to)) === range.to
  const inProgress = range.from <= today && today < range.to

  if (wholeMonths) {
    const count = differenceInCalendarMonths(to, from) + 1
    const previousStart = subMonths(from, count)
    const previousEnd = inProgress
      ? subMonths(parseDate(today), count)
      : endOfMonth(subMonths(to, count))
    return { from: toISODate(previousStart), to: toISODate(previousEnd) }
  }

  const length = daysBetween(range.from, range.to) + 1
  return { from: shiftDays(range.from, -length), to: shiftDays(range.from, -1) }
}

const CALENDAR_LOCALES: Record<Language, Locale> = { en: enUS, km }

/** Month and weekday names follow the language; the order follows the date preference. */
export function formatDate(
  date: ISODate,
  preference: DateFormat = 'medium',
  variant: 'pattern' | 'short' = 'pattern',
  language: Language = 'en',
): string {
  const entry = DATE_FORMATS.find((item) => item.value === preference) ?? DATE_FORMATS[0]
  return format(parseDate(date), entry[variant], { locale: CALENDAR_LOCALES[language] })
}

export const formatWeekday = (date: ISODate, long = false, language: Language = 'en'): string =>
  format(parseDate(date), long ? 'EEEE' : 'EEE', { locale: CALENDAR_LOCALES[language] })

export const formatMonth = (
  month: string,
  pattern = 'MMMM yyyy',
  language: Language = 'en',
): string => format(parseDate(`${month}-01`), pattern, { locale: CALENDAR_LOCALES[language] })
