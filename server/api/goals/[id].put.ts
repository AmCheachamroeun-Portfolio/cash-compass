import { goalSchema } from '#shared/schemas'
import { saveGoal } from '../../services/planning'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  return saveGoal(context, await parseBody(context.event, goalSchema), id)
})
