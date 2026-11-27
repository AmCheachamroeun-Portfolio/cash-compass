import { isLanguage, LANGUAGE_COOKIE } from '#shared/i18n'

/** Applies the saved language before the first render, on the server and in the browser. */
export default defineNuxtPlugin({
  name: 'cashcompass:language',
  dependsOn: ['i18n:plugin'],
  async setup(nuxtApp) {
    const saved = useCookie(LANGUAGE_COOKIE).value
    if (isLanguage(saved)) await nuxtApp.$i18n.setLocale(saved)
  },
})
