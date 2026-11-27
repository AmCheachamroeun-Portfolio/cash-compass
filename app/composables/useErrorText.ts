import type { z } from 'zod'
import { localizeMessage } from '#shared/errors-km'

/** Shows error and form messages in the interface language. */
export function useErrorText() {
  const { language } = useLanguage()
  const say = (message: string) => localizeMessage(message, language.value)

  /** A form schema whose messages come out translated. */
  const localized = <S extends z.ZodType>(schema: S): S =>
    ({
      '~standard': {
        ...schema['~standard'],
        validate: async (value: unknown) => {
          const result = await schema['~standard'].validate(value)
          return result.issues
            ? { issues: result.issues.map((i) => ({ ...i, message: say(i.message) })) }
            : result
        },
      },
    }) as unknown as S

  return { say, explain: (error: unknown) => say(errorMessage(error)), localized }
}
