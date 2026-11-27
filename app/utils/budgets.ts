import type { BudgetStatus } from '#shared/finance/budgets'

/** Status is always shown with an icon and words, never colour alone. */
export const budgetView = (status: BudgetStatus) =>
  (
    ({
      healthy: { tone: 'primary', text: 'text-positive', icon: 'i-lucide-circle-check' },
      approaching: { tone: 'caution', text: 'text-caution', icon: 'i-lucide-triangle-alert' },
      exceeded: { tone: 'negative', text: 'text-negative', icon: 'i-lucide-circle-alert' },
    }) as const
  )[status]
