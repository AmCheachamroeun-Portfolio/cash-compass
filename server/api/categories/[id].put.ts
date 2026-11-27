import { categorySchema } from '#shared/schemas'
import { saveCategory } from '../../services/planning'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  return saveCategory(context, await parseBody(context.event, categorySchema), id)
})
