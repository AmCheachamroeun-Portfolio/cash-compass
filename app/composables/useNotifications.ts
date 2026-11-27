import { todayISO } from '#shared/finance/dates'
import { buildNotifications, type Notice } from '#shared/finance/notifications'

/** Current notices and which of them are unread. */
export function useNotifications() {
  const store = useFinanceStore()
  const { run } = useAction()

  const notices = computed<Notice[]>(() =>
    store.status === 'ready' && store.workspace
      ? buildNotifications(store.workspace, store.ledger, todayISO())
      : [],
  )
  const read = computed(() => new Set(store.workspace?.notifications.read ?? []))
  const unread = computed(() => notices.value.filter((n) => !read.value.has(n.key)))

  const setRead = (keys: string[], value: boolean) =>
    run(() => store.setNotificationsRead(keys, value))

  return { notices, unread, isRead: (notice: Notice) => read.value.has(notice.key), setRead }
}
