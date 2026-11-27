import { rateSchema } from '#shared/schemas'
import { saveRate } from '../../services/user'

export default defineApiHandler(async (context) =>
  saveRate(context, await parseBody(context.event, rateSchema)),
)
