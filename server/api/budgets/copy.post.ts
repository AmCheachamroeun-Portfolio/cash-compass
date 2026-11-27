import { copyBudgetsSchema } from '#shared/schemas'
import { copyBudgets } from '../../services/planning'

export default defineApiHandler(async (context) => {
  const { from, to } = await parseBody(context.event, copyBudgetsSchema)
  return { count: await copyBudgets(context, from, to) }
})
