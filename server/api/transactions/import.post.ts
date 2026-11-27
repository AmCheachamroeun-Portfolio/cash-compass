import { importSchema } from '#shared/schemas'
import { importTransactions } from '../../services/transactions'

export default defineApiHandler(async (context) => {
  const { rows } = await parseBody(context.event, importSchema)
  return { count: await importTransactions(context, rows) }
})
