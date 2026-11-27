export function useDemoControls() {
  const store = useFinanceStore()
  const mode = useAppMode()
  const confirm = useConfirm()
  const { run } = useAction()
  const { t } = useLanguage()

  return {
    async reset() {
      const yes = await confirm.ask({
        title: t('demo.resetTitle'),
        description: t('demo.resetDescription'),
        confirmLabel: t('demo.resetConfirm'),
        destructive: true,
      })
      if (!yes) return
      await run(async () => {
        useDemoRepository().reset()
        store.reset()
        await store.load()
      }, t('demo.restored'))
    },
    async exit() {
      await navigateTo('/')
      mode.leaveDemo()
    },
  }
}
