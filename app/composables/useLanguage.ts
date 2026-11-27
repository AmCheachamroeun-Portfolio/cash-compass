import {
  DEFAULT_LANGUAGE,
  intlTag,
  isLanguage,
  LANGUAGE_COOKIE,
  type Language,
  type Translate,
} from '#shared/i18n'

/** The interface language and a translator that shared, framework-free code accepts. */
export function useLanguage() {
  const i18n = useI18n()
  const saved = useCookie<string>(LANGUAGE_COOKIE, { maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' })
  const language = computed<Language>(() =>
    isLanguage(i18n.locale.value) ? i18n.locale.value : DEFAULT_LANGUAGE,
  )
  const translate: Translate = (key, values) =>
    // A numeric `count` also chooses the singular or plural wording.
    typeof values?.count === 'number'
      ? i18n.t(key, values, values.count)
      : i18n.t(key, values ?? {})

  async function setLanguage(next: Language) {
    saved.value = next
    await i18n.setLocale(next)
  }

  return {
    t: translate,
    language,
    /** The locale for `Intl` number and date formatting. */
    locale: computed(() => intlTag(language.value)),
    setLanguage,
  }
}
