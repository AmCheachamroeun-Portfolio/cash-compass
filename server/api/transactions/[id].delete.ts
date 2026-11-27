import { deleteTransaction } from '../../services/transactions'

export default defineApiHandler(async (context) =>
  deleteTransaction(context, routeId(context.event)),
)
