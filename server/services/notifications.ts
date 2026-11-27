import type { MutedNotificationsInput, NotificationReadInput } from '#shared/schemas'
import type { ApiContext } from '../utils/api'
import { unwrap } from '../utils/db'

export async function setNotificationsRead(
  { db, userId }: ApiContext,
  { keys, read }: NotificationReadInput,
) {
  const table = db.from('notification_reads')
  if (!read) {
    await unwrap(table.delete().eq('user_id', userId).in('key', keys))
    return
  }
  // Marking something read twice keeps the first time.
  await unwrap(
    table.upsert(
      keys.map((key) => ({ user_id: userId, key })),
      { onConflict: 'user_id,key', ignoreDuplicates: true },
    ),
  )
}

export async function setMutedNotifications(
  { db, userId }: ApiContext,
  { muted }: MutedNotificationsInput,
) {
  await unwrap(db.from('user_preferences').upsert({ user_id: userId, muted_notifications: muted }))
}
