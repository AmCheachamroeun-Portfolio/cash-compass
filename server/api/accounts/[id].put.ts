import { accountSchema } from '#shared/schemas'
import { saveAccount } from '../../services/planning'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  return saveAccount(context, await parseBody(context.event, accountSchema), id)
})
