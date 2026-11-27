import { presetRange, todayISO, type PeriodPreset } from '#shared/finance/dates'
import type { DateRange } from '#shared/types/domain'

/** The date filter shared by the overview and analytics screens. */
export function usePeriod(key: string, initial: Exclude<PeriodPreset, 'custom'> = 'this-month') {
  const preset = useState<PeriodPreset>(`${key}-preset`, () => initial)
  const custom = useState<DateRange>(`${key}-custom`, () => presetRange('last-3-months'))

  const range = computed<DateRange>(() => {
    if (preset.value !== 'custom') return presetRange(preset.value, todayISO())
    const { from, to } = custom.value
    // A half-typed or reversed range falls back to something sensible.
    if (!from || !to || from < '1970-01-01') return presetRange('this-month')
    return from <= to ? { from, to } : { from: to, to: from }
  })

  return { preset, custom, range }
}
