import { MAX_DEMO_RECEIPT_BYTES, RECEIPT_TYPES } from '#shared/finance/constants'
import { todayISO } from '#shared/finance/dates'
import { DomainError } from '#shared/finance/errors'
import { filterTransactions, paginate, sortTransactions } from '#shared/finance/query'
import * as engine from '#shared/demo/engine'
import { createDemoState } from '#shared/demo/seed'
import type { FinanceRepository } from './types'

export const DEMO_STORAGE_KEY = 'cashcompass:demo:v1'

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Keeps the fictional workspace in this browser. Nothing is sent anywhere. */
export function createDemoRepository(storage: Storage): FinanceRepository & { reset(): void } {
  let cached: engine.DemoState | null = null

  function load(): engine.DemoState {
    if (cached) return cached
    try {
      const saved = JSON.parse(storage.getItem(DEMO_STORAGE_KEY) ?? 'null')
      if (saved?.version === 1 && Array.isArray(saved.transactions)) return (cached = saved)
    } catch {
      // Unreadable or blocked storage: start from fresh sample data.
    }
    cached = createDemoState(todayISO())
    try {
      storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(cached))
    } catch {
      // Private browsing may refuse writes; the demo then lasts for this visit.
    }
    return cached
  }

  /** Changes are applied to a copy and committed only if every step succeeds. */
  async function write<T>(change: (draft: engine.DemoState) => T): Promise<T> {
    const draft = structuredClone(load())
    const result = change(draft)
    try {
      storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(draft))
    } catch {
      throw new DomainError('Browser storage is full. Remove a receipt or reset the demo.')
    }
    cached = draft
    return result
  }

  const run = async (change: (draft: engine.DemoState) => unknown) => {
    await write(change)
  }
  const copy = <T>(value: T): T => structuredClone(value)

  return {
    reset() {
      storage.removeItem(DEMO_STORAGE_KEY)
      cached = null
    },
    getWorkspace: async () => engine.toWorkspace(load()),
    getLedger: async (from) => copy(load().transactions.filter((t) => t.date >= from)),
    async listTransactions(query) {
      const matches = filterTransactions(load().transactions, query)
      const sorted = sortTransactions(matches, query.sort, query.direction)
      return copy(paginate(sorted, query.page, query.pageSize))
    },
    exportTransactions: async (query) =>
      copy(
        sortTransactions(
          filterTransactions(load().transactions, query),
          query.sort,
          query.direction,
        ),
      ),

    saveTransaction: (input, id) => run((s) => engine.saveTransaction(s, input, id)),
    deleteTransaction: (id) => run((s) => engine.deleteTransaction(s, id)),
    importTransactions: (rows) => write((s) => engine.importTransactions(s, rows)),
    saveAccount: (input, id) => run((s) => engine.saveAccount(s, input, id)),
    setAccountArchived: (id, archived) => run((s) => engine.setAccountArchived(s, id, archived)),
    deleteAccount: (id) => run((s) => engine.deleteAccount(s, id)),
    saveCategory: (input, id) => run((s) => engine.saveCategory(s, input, id)),
    setCategoryArchived: (id, archived) => run((s) => engine.setCategoryArchived(s, id, archived)),
    saveBudget: (input) => run((s) => engine.saveBudget(s, input)),
    deleteBudget: (id) => run((s) => engine.deleteBudget(s, id)),
    copyBudgets: (from, to) => write((s) => engine.copyBudgets(s, from, to)),
    saveGoal: (input, id) => run((s) => engine.saveGoal(s, input, id)),
    deleteGoal: (id) => run((s) => engine.deleteGoal(s, id)),
    addContribution: (input) => run((s) => engine.addContribution(s, input)),
    deleteContribution: (id) => run((s) => engine.deleteContribution(s, id)),
    saveRecurring: (input, id) => run((s) => engine.saveRecurring(s, input, id)),
    setRecurringStatus: (id, status, today) =>
      run((s) => engine.setRecurringStatus(s, id, status, today)),
    deleteRecurring: (id) => run((s) => engine.deleteRecurring(s, id)),
    processRecurring: (today) => write((s) => engine.processRecurring(s, today)),
    saveRate: (input) => run((s) => engine.saveRate(s, input)),
    deleteRate: (id) => run((s) => engine.deleteRate(s, id)),
    updateProfile: (input) => run((s) => engine.updateProfile(s, input)),
    updatePreferences: (input) => run((s) => engine.updatePreferences(s, input)),
    completeOnboarding: async () => {},

    // Receipts are held inline as data URLs, so the limit is much smaller.
    async uploadReceipt(file) {
      if (!(RECEIPT_TYPES as readonly string[]).includes(file.type)) {
        throw new DomainError('Upload a JPEG, PNG, WebP or PDF file.')
      }
      if (file.size > MAX_DEMO_RECEIPT_BYTES) {
        throw new DomainError('In the demo, receipts must be 400 KB or smaller.')
      }
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new DomainError('The file could not be read.'))
        reader.readAsDataURL(file)
      })
    },
    async getReceiptUrl(path) {
      return URL.createObjectURL(await (await fetch(path)).blob())
    },
    discardReceipt: async () => {},
  }
}
