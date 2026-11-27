import { onboardingSchema } from '#shared/schemas'
import { completeOnboarding } from '../services/user'

export default defineApiHandler(async (context) =>
  completeOnboarding(context, await parseBody(context.event, onboardingSchema)),
)
