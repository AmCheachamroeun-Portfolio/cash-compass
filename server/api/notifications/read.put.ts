import { notificationReadSchema } from '#shared/schemas'
import { setNotificationsRead } from '../../services/notifications'

export default defineApiHandler(async (context) =>
  setNotificationsRead(context, await parseBody(context.event, notificationReadSchema)),
)
