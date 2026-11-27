/** Languages the interface is available in. English is the default. */
export const LANGUAGES = [
  { code: 'en', tag: 'en-US', name: 'English' },
  { code: 'km', tag: 'km-KH', name: 'ខ្មែរ' },
] as const

export type Language = (typeof LANGUAGES)[number]['code']

export const DEFAULT_LANGUAGE: Language = 'en'
export const LANGUAGE_COOKIE = 'cc-locale'

export const isLanguage = (value: unknown): value is Language =>
  LANGUAGES.some((language) => language.code === value)

/** The `Intl` locale used to format numbers and dates in a language. */
export const intlTag = (language: Language): string =>
  LANGUAGES.find((item) => item.code === language)!.tag

/**
 * The locale numbers are written in. Browsers do not all carry Khmer number data
 * (Chrome does not), so Khmer pages use Western digits with comma grouping, which
 * then look the same in every browser and in the PDF.
 */
export const numberLocale = (tag: string): string => (tag.startsWith('km') ? 'en-US' : tag)

/** Each language has one message file per namespace, in `i18n/locales/<code>/`. */
export const MESSAGE_FILES = [
  'common',
  'ui',
  'tx',
  'accounts',
  'screens',
  'report',
  'planning',
  'site',
] as const

/** The part of a translator that framework-independent code needs. */
export type Translate = (key: string, values?: Record<string, unknown>) => string
