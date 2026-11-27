import { transactionSchema } from '#shared/schemas'
import { saveTransaction } from '../../services/transactions'

export default defineApiHandler(async (context) =>
  saveTransaction(context, await parseBody(context.event, transactionSchema)),
)
