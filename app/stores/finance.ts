import { startOfMonth, subMonths } from 'date-fns'
import { toISODate, todayISO } from '#shared/finance/dates'
import type { Reporting } from '#shared/finance/ledger'
import type { ISODate, NotificationSettings, Transaction, Workspace } from '#shared/types/domain'
import type { FinanceRepository } from '~/repositories/types'

const defaultLedgerStart = () => toISODate(startOfMonth(subMonths(new Date(), 13)))

export const useFinanceStore = defineStore('finance', () => {
  const workspace = shallowRef<Workspace | null>(null)
  const ledger = shallowRef<Transaction[]>([])
  /** The oldest date any screen has asked for. */
  const ledgerFrom = ref<ISODate>(defaultLedgerStart())
  /** The oldest date `ledger` actually covers; `null` until something has loaded. */
  const loadedFrom = ref<ISODate | null>(null)
  let pending: Promise<void> | null = null
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const error = ref('')
  /** Bumped after every change so lists that query separately know to reload. */
  const revision = ref(0)
  let generation = 0

  async function fetchData(repository: FinanceRepository) {
    const run = generation
    const from = ledgerFrom.value
    const [nextWorkspace, nextLedger] = await Promise.all([
      repository.getWorkspace(),
      repository.getLedger(from),
    ])
    // Ignore results that arrive after signing out or switching mode.
    if (run !== generation) return
    workspace.value = nextWorkspace
    ledger.value = nextLedger
    loadedFrom.value = from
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

  /** Notification state changes no figures, so nothing needs reloading. */
  async function updateNotifications(
    change: (repository: FinanceRepository) => Promise<void>,
    apply: (current: NotificationSettings) => NotificationSettings,
  ) {
    const run = generation
    await change(useRepository())
    const current = workspace.value
    if (run !== generation || !current) return
    workspace.value = { ...current, notifications: apply(current.notifications) }
  }

  const setNotificationsRead = (keys: string[], read: boolean) =>
    updateNotifications(
      (repository) => repository.setNotificationsRead({ keys, read }),
      (current) => ({
        ...current,
        read: read
          ? [...new Set([...current.read, ...keys])]
          : current.read.filter((key) => !keys.includes(key)),
      }),
    )

  const setMutedNotifications = (muted: NotificationSettings['muted']) =>
    updateNotifications(
      (repository) => repository.setMutedNotifications({ muted }),
      (current) => ({ ...current, muted }),
    )

  async function mutate<T>(change: (repository: FinanceRepository) => Promise<T>): Promise<T> {
    const result = await change(useRepository())
    await refresh()
    return result
  }

  /** Whether `ledger` holds everything dated on or after `from`. */
  const covers = (from: ISODate) => loadedFrom.value !== null && loadedFrom.value <= from

  /**
   * Loads older history when a screen asks for dates before what is held. Resolves
   * once the ledger covers them, so totals are never built from half a history.
   */
  async function ensureLedger(from: ISODate): Promise<void> {
    if (status.value !== 'ready' || covers(from)) return
    if (from < ledgerFrom.value) {
      ledgerFrom.value = from
      pending = null
    }
    if (!pending) {
      const run = generation
      const target = ledgerFrom.value
      const request: Promise<void> = useRepository()
        .getLedger(target)
        .then((older) => {
          // A request for even older history, or a sign-out, supersedes this one.
          if (run !== generation || target !== ledgerFrom.value) return
          ledger.value = older
          loadedFrom.value = target
        })
        .finally(() => {
          if (pending === request) pending = null
        })
      pending = request
    }
    const run = generation
    await pending
    if (run === generation) await ensureLedger(from)
  }

  function reset() {
    generation += 1
    workspace.value = null
    ledger.value = []
    ledgerFrom.value = defaultLedgerStart()
    loadedFrom.value = null
    pending = null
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
    setNotificationsRead,
    setMutedNotifications,
    covers,
    ensureLedger,
    recordDuePayments,
    reset,
  }
})
