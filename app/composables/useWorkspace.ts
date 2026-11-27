import type {
  Account,
  Category,
  CurrencyCode,
  ISODate,
  Money,
  Workspace,
} from '#shared/types/domain'
import { formatDate } from '#shared/finance/dates'
import { formatMoney, type FormatOptions } from '#shared/finance/money'

/** Loaded workspace data plus formatting that follows the person's preferences. */
export function useWorkspace() {
  const store = useFinanceStore()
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
      formatMoney(amount, code, options),
    date: (value: ISODate, variant: 'pattern' | 'short' = 'pattern') =>
      formatDate(value, store.workspace?.preferences.dateFormat, variant),
  }
}
