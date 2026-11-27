import { deleteContribution } from '../../services/planning'

export default defineApiHandler(async (context) =>
  deleteContribution(context, routeId(context.event)),
)
