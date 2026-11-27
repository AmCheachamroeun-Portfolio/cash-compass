import { goalSchema } from '#shared/schemas'
import { saveGoal } from '../../services/planning'

export default defineApiHandler(async (context) =>
  saveGoal(context, await parseBody(context.event, goalSchema)),
)
