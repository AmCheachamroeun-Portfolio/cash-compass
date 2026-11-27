import { deleteGoal } from '../../services/planning'

export default defineApiHandler(async (context) => deleteGoal(context, routeId(context.event)))
