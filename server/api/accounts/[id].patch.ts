import { archiveSchema } from '#shared/schemas'
import { setAccountArchived } from '../../services/planning'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  const { archived } = await parseBody(context.event, archiveSchema)
  return setAccountArchived(context, id, archived)
})
