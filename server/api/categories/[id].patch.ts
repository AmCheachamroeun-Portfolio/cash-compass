import { archiveSchema } from '#shared/schemas'
import { setCategoryArchived } from '../../services/planning'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  const { archived } = await parseBody(context.event, archiveSchema)
  return setCategoryArchived(context, id, archived)
})
