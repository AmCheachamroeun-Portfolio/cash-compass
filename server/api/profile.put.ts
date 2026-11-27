import { profileSchema } from '#shared/schemas'
import { updateProfile } from '../services/user'

export default defineApiHandler(async (context) =>
  updateProfile(context, await parseBody(context.event, profileSchema)),
)
