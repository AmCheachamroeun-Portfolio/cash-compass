import type { Transaction } from '#shared/types/domain'

export function useTransactionActions() {
  const { store, money, accountsById } = useWorkspace()
  const editor = useTransactionEditor()
  const confirm = useConfirm()
  const { run } = useAction()
  const { t } = useLanguage()

  async function remove(transaction: Transaction) {
    const currency = accountsById.value.get(transaction.accountId)!.currency
    const yes = await confirm.ask({
      title: t('tx.deleteTitle'),
      description: t('tx.deleteDescription', {
        name: transaction.description,
        amount: money(transaction.amount, currency),
      }),
      confirmLabel: t('ui.delete'),
      destructive: true,
    })
    if (yes) {
      await run(
        () => store.mutate((repo) => repo.deleteTransaction(transaction.id)),
        t('tx.deleted'),
      )
    }
  }

  async function openReceipt(transaction: Transaction) {
    // Opened synchronously so the browser does not treat it as a pop-up.
    const tab = window.open('', '_blank')
    const ok = await run(async () => {
      const url = await useRepository().getReceiptUrl(transaction.receiptPath!)
      if (tab) {
        tab.opener = null
        tab.location.href = url
      }
    })
    if (!ok) tab?.close()
  }

  const menu = (transaction: Transaction) => [
    [
      { label: t('ui.edit'), icon: 'i-lucide-pencil', onSelect: () => editor.edit(transaction) },
      {
        label: t('tx.duplicate'),
        icon: 'i-lucide-copy',
        onSelect: () => editor.duplicate(transaction),
      },
      ...(transaction.receiptPath
        ? [
            {
              label: t('tx.viewReceipt'),
              icon: 'i-lucide-paperclip',
              onSelect: () => openReceipt(transaction),
            },
          ]
        : []),
    ],
    [
      {
        label: t('ui.delete'),
        icon: 'i-lucide-trash-2',
        color: 'error' as const,
        onSelect: () => remove(transaction),
      },
    ],
  ]

  return { menu, remove, openReceipt }
}
