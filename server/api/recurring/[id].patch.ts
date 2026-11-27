import { statusSchema } from '#shared/schemas'
import { setRecurringStatus } from '../../services/recurring'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  const { status, today } = await parseBody(context.event, statusSchema)
  return setRecurringStatus(context, id, status, today)
})
