import { contributionSchema } from '#shared/schemas'
import { addContribution } from '../../services/planning'

export default defineApiHandler(async (context) =>
  addContribution(context, await parseBody(context.event, contributionSchema)),
)
