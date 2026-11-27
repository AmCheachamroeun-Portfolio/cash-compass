import { deleteRecurring } from '../../services/recurring'

export default defineApiHandler(async (context) => deleteRecurring(context, routeId(context.event)))
