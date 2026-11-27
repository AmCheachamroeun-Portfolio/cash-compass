import { transactionSchema } from '#shared/schemas'
import { saveTransaction } from '../../services/transactions'

export default defineApiHandler(async (context) => {
  const id = routeId(context.event)
  return saveTransaction(context, await parseBody(context.event, transactionSchema), id)
})
