import { deleteRate } from '../../services/user'

export default defineApiHandler(async (context) => deleteRate(context, routeId(context.event)))
