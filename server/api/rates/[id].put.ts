import { rateSchema } from '#shared/schemas'
import { saveRate } from '../../services/user'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  return saveRate(context, await parseBody(context.event, rateSchema), id)
})
