import type { Transaction, TransactionType } from '#shared/types/domain'

export interface EditorState {
  open: boolean
  mode: 'create' | 'edit' | 'duplicate'
  source: Transaction | null
  type: TransactionType
  accountId?: string
  /** The date a new entry starts with. */
  date?: string
}

/** Opens the single transaction form from anywhere in the app. */
export function useTransactionEditor() {
  const state = useState<EditorState>('transaction-editor', () => ({
    open: false,
    mode: 'create',
    source: null,
    type: 'expense',
  }))

  return {
    state,
    create(options: { type?: TransactionType; accountId?: string; date?: string } = {}) {
      state.value = {
        open: true,
        mode: 'create',
        source: null,
        type: options.type ?? 'expense',
        accountId: options.accountId,
        date: options.date,
      }
    },
    edit(source: Transaction) {
      state.value = { open: true, mode: 'edit', source, type: source.type }
    },
    duplicate(source: Transaction) {
      state.value = { open: true, mode: 'duplicate', source, type: source.type }
    },
    close() {
      state.value = { ...state.value, open: false }
    },
  }
}
