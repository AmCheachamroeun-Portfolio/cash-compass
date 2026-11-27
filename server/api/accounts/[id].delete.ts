import { deleteAccount } from '../../services/planning'

export default defineApiHandler(async (context) => deleteAccount(context, routeId(context.event)))
