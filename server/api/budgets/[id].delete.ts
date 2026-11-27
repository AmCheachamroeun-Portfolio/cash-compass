import { deleteBudget } from '../../services/planning'

export default defineApiHandler(async (context) => deleteBudget(context, routeId(context.event)))
