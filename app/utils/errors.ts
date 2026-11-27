import { DomainError } from '#shared/finance/errors'

const FALLBACK = 'Something went wrong. Please try again.'

/** Plain wording for the sign-in provider's error codes. */
const AUTH_MESSAGES: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password.',
  email_not_confirmed: 'Confirm your email address first. Check your inbox for the link.',
  over_request_rate_limit: 'Too many attempts. Wait a moment and try again.',
  over_email_send_rate_limit: 'Too many emails were requested. Wait a while and try again.',
  weak_password: 'Choose a stronger password.',
  same_password: 'Choose a password you have not just used.',
  signup_disabled: 'New registrations are turned off.',
}

/** A message that is safe and useful to show. Unknown errors stay generic. */
export function errorMessage(error: unknown): string {
  if (error instanceof DomainError) return error.message
  const value = error as {
    name?: string
    message?: string
    statusCode?: number
    data?: { data?: { message?: string } }
    __isAuthError?: boolean
    code?: string
  }
  if (value?.data?.data?.message) return value.data.data.message
  if (value?.__isAuthError) return AUTH_MESSAGES[value.code ?? ''] ?? FALLBACK
  if (value?.name === 'FetchError' && !value.statusCode) {
    return 'Could not reach the server. Check your connection.'
  }
  return FALLBACK
}
