import { accountSchema } from '#shared/schemas'
import { saveAccount } from '../../services/planning'

export default defineApiHandler(async (context) =>
  saveAccount(context, await parseBody(context.event, accountSchema)),
)
