import { ledgerQuerySchema } from '#shared/schemas'
import { ledger } from '../../services/transactions'

export default defineApiHandler(async (context) =>
  ledger(context, parseQuery(context.event, ledgerQuerySchema).from),
)
