import { transactionQuerySchema } from '#shared/schemas'
import { listTransactions } from '../../services/transactions'

export default defineApiHandler(async (context) =>
  listTransactions(context, parseQuery(context.event, transactionQuerySchema)),
)
