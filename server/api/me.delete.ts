import { deleteAccountSchema } from '#shared/schemas'
import { deleteOwnAccount } from '../services/user'

export default defineApiHandler(async (context) => {
  const { password } = await parseBody(context.event, deleteAccountSchema)
  return deleteOwnAccount(context, password)
})
