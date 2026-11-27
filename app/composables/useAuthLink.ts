/**
 * For pages opened from an email. The Supabase client exchanges the code in the
 * address for a session; this waits for that and reports the outcome.
 */
export function useAuthLink() {
  const { isConfigured } = useAppMode()
  const client = useSupabaseClient()
  const user = useSupabaseUser()
  const state = ref<'checking' | 'signed-in' | 'invalid' | 'unconfigured'>('checking')

  onMounted(async () => {
    if (!isConfigured) {
      state.value = 'unconfigured'
      return
    }
    const failed = /[?#&]error(_code|_description)?=/.test(window.location.href)
    const { data } = await client.auth.getSession()
    if (failed || !data.session) {
      state.value = 'invalid'
      return
    }
    const { data: claims } = await client.auth.getClaims()
    user.value = claims?.claims ?? null
    state.value = 'signed-in'
  })

  return state
}
