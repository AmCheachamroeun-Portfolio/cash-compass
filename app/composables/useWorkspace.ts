import type {
  Account,
  Category,
  CurrencyCode,
  ISODate,
  Money,
  Workspace,
} from '#shared/types/domain'
import { categoryLabel } from '#shared/finance/categories'
import { formatDate, formatMonth } from '#shared/finance/dates'
import { formatMoney, type FormatOptions } from '#shared/finance/money'

/** Loaded workspace data plus formatting that follows the person's preferences. */
export function useWorkspace() {
  const store = useFinanceStore()
  const { t, language, locale } = useLanguage()
  // Screens render only after the layout has loaded the workspace.
  const data = computed(() => store.workspace as Workspace)
  const currency = computed(() => data.value.preferences.currency)
  const accountsById = computed(
    () => new Map<string, Account>(data.value.accounts.map((a) => [a.id, a])),
  )
  const categoriesById = computed(
    () => new Map<string, Category>(data.value.categories.map((c) => [c.id, c])),
  )
  const activeAccounts = computed(() => data.value.accounts.filter((a) => !a.archivedAt))

  return {
    store,
    data,
    currency,
    accountsById,
    categoriesById,
    activeAccounts,
    money: (amount: Money, code: CurrencyCode = currency.value, options?: FormatOptions) =>
      formatMoney(amount, code, { locale: locale.value, ...options }),
    /** A month such as `2026-11`, written out. */
    monthName: (value: string, pattern = 'MMMM yyyy') =>
      formatMonth(value, pattern, language.value),
    /** Starter categories are translated; names the person typed are shown as typed. */
    categoryName: (category: Category | undefined | null) =>
      category ? categoryLabel(category, t) : undefined,
    date: (value: ISODate, variant: 'pattern' | 'short' = 'pattern') =>
      formatDate(value, store.workspace?.preferences.dateFormat, variant, language.value),
  }
}
