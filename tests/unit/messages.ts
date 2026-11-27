import { MESSAGE_FILES } from '#shared/i18n'

type Messages = { [key: string]: string | Messages }

const load = async (code: 'en' | 'km'): Promise<Messages> => {
  const files = await Promise.all(
    MESSAGE_FILES.map(
      async (file) => (await import(`../../i18n/locales/${code}/${file}.ts`)).default as Messages,
    ),
  )
  return Object.assign({}, ...files)
}

/** Every message of each language, merged the way the application merges them. */
export const messages = { en: await load('en'), km: await load('km') }
