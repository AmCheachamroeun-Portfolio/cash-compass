export function useDemoControls() {
  const store = useFinanceStore()
  const mode = useAppMode()
  const confirm = useConfirm()
  const { run } = useAction()

  return {
    async reset() {
      const yes = await confirm.ask({
        title: 'Reset demo data?',
        description: 'Your changes in this browser are discarded and the sample data is restored.',
        confirmLabel: 'Reset demo',
        destructive: true,
      })
      if (!yes) return
      await run(async () => {
        useDemoRepository().reset()
        store.reset()
        await store.load()
      }, 'Demo data restored')
    },
    async exit() {
      await navigateTo('/')
      mode.leaveDemo()
    },
  }
}
