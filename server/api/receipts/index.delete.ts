import { z } from 'zod'
import { removeUnusedReceipt } from '../../services/receipts'

const query = z.object({ path: z.string().max(200) })

export default defineApiHandler(async (context) =>
  removeUnusedReceipt(context, parseQuery(context.event, query).path),
)
