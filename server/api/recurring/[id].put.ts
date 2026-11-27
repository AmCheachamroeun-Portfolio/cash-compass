import { recurringSchema } from '#shared/schemas'
import { saveRecurring } from '../../services/recurring'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  return saveRecurring(context, await parseBody(context.event, recurringSchema), id)
})
