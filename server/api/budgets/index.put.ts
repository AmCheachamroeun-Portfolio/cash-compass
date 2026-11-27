import { budgetSchema } from '#shared/schemas'
import { saveBudget } from '../../services/planning'

export default defineApiHandler(async (context) =>
  saveBudget(context, await parseBody(context.event, budgetSchema)),
)
