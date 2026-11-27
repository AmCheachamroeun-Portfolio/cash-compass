/** Registers the offline page. Skipped in development, where files change constantly. */
export default defineNuxtPlugin((nuxtApp) => {
  if (import.meta.dev || !('serviceWorker' in navigator)) return
  nuxtApp.hook('app:mounted', () => {
    // A failed registration only means there is no offline page.
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
})
