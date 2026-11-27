import { categorySchema } from '#shared/schemas'
import { saveCategory } from '../../services/planning'

export default defineApiHandler(async (context) =>
  saveCategory(context, await parseBody(context.event, categorySchema)),
)
