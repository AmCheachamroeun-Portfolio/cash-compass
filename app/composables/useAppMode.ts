import { isSupabaseConfigured } from '#shared/config'

/** Demo mode is remembered in a cookie; it never touches account data. */
export function useAppMode() {
  const cookie = useCookie<string | null>('cc-mode', {
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 30,
  })
  const config = useRuntimeConfig().public.supabase
  // Shared state mirrors the cookie so every caller sees a change at once.
  const mode = useState<string | null>('cc-mode', () => cookie.value ?? null)
  const isDemo = computed(() => mode.value === 'demo')

  return {
    isDemo,
    isConfigured: isSupabaseConfigured(config.url, config.key),
    async enterDemo() {
      cookie.value = mode.value = 'demo'
      useFinanceStore().reset()
      await navigateTo('/app')
    },
    leaveDemo() {
      cookie.value = mode.value = null
      useFinanceStore().reset()
    },
  }
}
