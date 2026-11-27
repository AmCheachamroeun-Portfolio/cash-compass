import { preferencesSchema } from '#shared/schemas'
import { updatePreferences } from '../services/user'

export default defineApiHandler(async (context) =>
  updatePreferences(context, await parseBody(context.event, preferencesSchema)),
)
