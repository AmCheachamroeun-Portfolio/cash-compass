/** Ends the session and clears everything held in memory. */
export function useSignOut() {
  const client = useSupabaseClient()
  const user = useSupabaseUser()
  const { leaveDemo } = useAppMode()

  return async (options: { to?: string; localOnly?: boolean } = {}) => {
    const { error } = await client.auth.signOut(options.localOnly ? { scope: 'local' } : undefined)
    if (error && !options.localOnly) throw error
    user.value = null
    await navigateTo(options.to ?? '/login')
    leaveDemo()
  }
}
