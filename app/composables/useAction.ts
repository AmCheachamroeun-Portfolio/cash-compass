/** Runs a change with a busy flag, a confirmation toast and a readable error. */
export function useAction() {
  const pending = ref(false)
  const toast = useToast()
  const { explain } = useErrorText()

  async function run(action: () => Promise<unknown>, success?: string): Promise<boolean> {
    if (pending.value) return false
    pending.value = true
    try {
      await action()
      if (success) toast.add({ title: success, icon: 'i-lucide-check', color: 'neutral' })
      return true
    } catch (error) {
      toast.add({ title: explain(error), icon: 'i-lucide-circle-alert', color: 'error' })
      return false
    } finally {
      pending.value = false
    }
  }

  return { pending, run }
}
