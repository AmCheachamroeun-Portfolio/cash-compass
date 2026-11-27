import { transactionQuerySchema } from '#shared/schemas'
import { exportTransactions } from '../../services/transactions'

export default defineApiHandler(async (context) =>
  exportTransactions(context, parseQuery(context.event, transactionQuerySchema)),
)
