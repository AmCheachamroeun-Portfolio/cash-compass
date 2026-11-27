import { mutedNotificationsSchema } from '#shared/schemas'
import { setMutedNotifications } from '../../services/notifications'

export default defineApiHandler(async (context) =>
  setMutedNotifications(context, await parseBody(context.event, mutedNotificationsSchema)),
)
