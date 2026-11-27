import { processRecurringSchema } from '#shared/schemas'
import { processRecurring } from '../../services/recurring'

export default defineApiHandler(async (context) => {
  const { today } = await parseBody(context.event, processRecurringSchema)
  return processRecurring(context, today)
})
