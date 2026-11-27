import { startOfMonth, subMonths } from 'date-fns'
import { toISODate, todayISO } from '#shared/finance/dates'
import type { Reporting } from '#shared/finance/ledger'
import type { ISODate, Transaction, Workspace } from '#shared/types/domain'
import type { FinanceRepository } from '~/repositories/types'

const defaultLedgerStart = () => toISODate(startOfMonth(subMonths(new Date(), 13)))

export const useFinanceStore = defineStore('finance', () => {
  const workspace = shallowRef<Workspace | null>(null)
  const ledger = shallowRef<Transaction[]>([])
  const ledgerFrom = ref<ISODate>(defaultLedgerStart())
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const error = ref('')
  /** Bumped after every change so lists that query separately know to reload. */
  const revision = ref(0)
  let generation = 0

  async function fetchData(repository: FinanceRepository) {
    const run = generation
    const [nextWorkspace, nextLedger] = await Promise.all([
      repository.getWorkspace(),
      repository.getLedger(ledgerFrom.value),
    ])
    // Ignore results that arrive after signing out or switching mode.
    if (run !== generation) return
    workspace.value = nextWorkspace
    ledger.value = nextLedger
  }

  async function load() {
    if (status.value === 'loading') return
    const repository = useRepository()
    const run = generation
    status.value = 'loading'
    error.value = ''
    try {
      await fetchData(repository)
      if (run !== generation) return
      status.value = 'ready'
    } catch (cause) {
      if (run !== generation) return
      error.value = errorMessage(cause)
      status.value = 'error'
      return
    }
    await recordDuePayments(repository)
  }

  /** Records scheduled transactions that have fallen due. Safe to repeat. */
  async function recordDuePayments(repository = useRepository()): Promise<number> {
    if (!workspace.value?.profile.onboardedAt) return 0
    try {
      const created = await repository.processRecurring(todayISO())
      if (created) await refresh()
      return created
    } catch {
      // The app stays usable; the next visit tries again.
      return 0
    }
  }

  async function refresh() {
    await fetchData(useRepository())
    revision.value += 1
  }

  async function mutate<T>(change: (repository: FinanceRepository) => Promise<T>): Promise<T> {
    const result = await change(useRepository())
    await refresh()
    return result
  }

  /** Loads older history when a screen asks for dates before what is held. */
  async function ensureLedger(from: ISODate) {
    if (from >= ledgerFrom.value || status.value !== 'ready') return
    ledgerFrom.value = from
    ledger.value = await useRepository().getLedger(from)
  }

  function reset() {
    generation += 1
    workspace.value = null
    ledger.value = []
    ledgerFrom.value = defaultLedgerStart()
    status.value = 'idle'
    error.value = ''
  }

  const reporting = computed<Reporting>(() => ({
    currency: workspace.value?.preferences.currency ?? 'USD',
    rates: workspace.value?.rates ?? [],
  }))

  return {
    workspace,
    ledger,
    status,
    error,
    revision,
    reporting,
    load,
    refresh,
    mutate,
    ensureLedger,
    recordDuePayments,
    reset,
  }
})
