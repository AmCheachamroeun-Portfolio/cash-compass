export default defineNuxtRouteMiddleware((to) => {
  const { isDemo, isConfigured } = useAppMode()
  const user = useSupabaseUser()
  const isApp = to.path === '/app' || to.path.startsWith('/app/')

  if (isApp || to.path === '/onboarding') {
    if (isDemo.value) return to.path === '/onboarding' ? navigateTo('/app') : undefined
    if (!isConfigured || !user.value) {
      return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
    }
    return
  }

  if ((to.path === '/login' || to.path === '/register') && user.value && !isDemo.value) {
    return navigateTo('/app')
  }
})
