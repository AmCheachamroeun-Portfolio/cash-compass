import type { ISODate } from '#shared/types/domain'

/** Keeps transaction history loaded back to the earliest date a screen needs. */
export function useLedgerRange(from: () => ISODate) {
  const store = useFinanceStore()
  const error = ref('')
  const ready = computed(() => store.covers(from()))

  async function load() {
    error.value = ''
    try {
      await store.ensureLedger(from())
    } catch (cause) {
      error.value = errorMessage(cause)
    }
  }
  watch(
    [from, ready, () => store.status],
    () => {
      if (!ready.value) load()
    },
    { immediate: true },
  )

  return { ready, error, retry: load }
}
