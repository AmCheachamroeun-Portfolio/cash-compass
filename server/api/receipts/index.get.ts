import { z } from 'zod'
import { receiptUrl } from '../../services/receipts'

const query = z.object({ path: z.string().max(200) })

export default defineApiHandler(async (context) =>
  receiptUrl(context, parseQuery(context.event, query).path),
)
