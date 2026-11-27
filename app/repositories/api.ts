import type { Page, Transaction, TransactionQuery, Workspace } from '#shared/types/domain'
import type { FinanceRepository } from './types'

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

/** Account mode: every call goes through the authenticated Nitro API. */
export function createApiRepository(): FinanceRepository {
  const request = <T>(
    url: string,
    method: Method = 'GET',
    options: { body?: object; query?: object } = {},
  ) =>
    $fetch<T>(url, {
      method,
      body: options.body as Record<string, unknown> | undefined,
      query: options.query as Record<string, unknown> | undefined,
    }) as Promise<T>

  const send = async (url: string, method: Method, body?: object) => {
    await request(url, method, { body })
  }
  const save = (base: string, input: object, id?: string) =>
    send(id ? `${base}/${id}` : base, id ? 'PUT' : 'POST', input)

  // Empty filters are left out of the query string.
  const clean = (query: Partial<TransactionQuery>) =>
    Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined && v !== ''))

  return {
    getWorkspace: () => request<Workspace>('/api/workspace'),
    getLedger: (from) =>
      request<Transaction[]>('/api/transactions/ledger', 'GET', { query: { from } }),
    listTransactions: (query) =>
      request<Page<Transaction>>('/api/transactions', 'GET', { query: clean(query) }),
    exportTransactions: (query) =>
      request<Transaction[]>('/api/transactions/export', 'GET', { query: clean(query) }),

    saveTransaction: (input, id) => save('/api/transactions', input, id),
    deleteTransaction: (id) => send(`/api/transactions/${id}`, 'DELETE'),
    importTransactions: async (rows) =>
      (await request<{ count: number }>('/api/transactions/import', 'POST', { body: { rows } }))
        .count,

    saveAccount: (input, id) => save('/api/accounts', input, id),
    setAccountArchived: (id, archived) => send(`/api/accounts/${id}`, 'PATCH', { archived }),
    deleteAccount: (id) => send(`/api/accounts/${id}`, 'DELETE'),
    saveCategory: (input, id) => save('/api/categories', input, id),
    setCategoryArchived: (id, archived) => send(`/api/categories/${id}`, 'PATCH', { archived }),

    saveBudget: (input) => send('/api/budgets', 'PUT', input),
    deleteBudget: (id) => send(`/api/budgets/${id}`, 'DELETE'),
    copyBudgets: async (from, to) =>
      (await request<{ count: number }>('/api/budgets/copy', 'POST', { body: { from, to } })).count,

    saveGoal: (input, id) => save('/api/goals', input, id),
    deleteGoal: (id) => send(`/api/goals/${id}`, 'DELETE'),
    addContribution: (input) => send('/api/contributions', 'POST', input),
    deleteContribution: (id) => send(`/api/contributions/${id}`, 'DELETE'),

    saveRecurring: (input, id) => save('/api/recurring', input, id),
    setRecurringStatus: (id, status, today) =>
      send(`/api/recurring/${id}`, 'PATCH', { status, today }),
    deleteRecurring: (id) => send(`/api/recurring/${id}`, 'DELETE'),
    processRecurring: async (today) =>
      (await request<{ created: number }>('/api/recurring/process', 'POST', { body: { today } }))
        .created,

    setNotificationsRead: (input) => send('/api/notifications/read', 'PUT', input),
    setMutedNotifications: (input) => send('/api/notifications/muted', 'PUT', input),
    saveRate: (input, id) => send(id ? `/api/rates/${id}` : '/api/rates', 'PUT', input),
    deleteRate: (id) => send(`/api/rates/${id}`, 'DELETE'),
    updateProfile: (input) => send('/api/profile', 'PUT', input),
    updatePreferences: (input) => send('/api/preferences', 'PUT', input),
    completeOnboarding: (input) => send('/api/onboarding', 'POST', input),

    async uploadReceipt(file) {
      const body = new FormData()
      body.append('file', file)
      return (await $fetch<{ path: string }>('/api/receipts', { method: 'POST', body })).path
    },
    getReceiptUrl: async (path) =>
      (await request<{ url: string }>('/api/receipts', 'GET', { query: { path } })).url,
    discardReceipt: async (path) => {
      await request('/api/receipts', 'DELETE', { query: { path } })
    },
  }
}
