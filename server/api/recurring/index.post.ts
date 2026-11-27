import { recurringSchema } from '#shared/schemas'
import { saveRecurring } from '../../services/recurring'

export default defineApiHandler(async (context) =>
  saveRecurring(context, await parseBody(context.event, recurringSchema)),
)
