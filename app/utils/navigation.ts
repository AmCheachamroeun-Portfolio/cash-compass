export const NAVIGATION = [
  { label: 'Overview', to: '/app', icon: 'i-lucide-layout-grid' },
  { label: 'Transactions', to: '/app/transactions', icon: 'i-lucide-arrow-left-right' },
  { label: 'Accounts', to: '/app/accounts', icon: 'i-lucide-wallet' },
  { label: 'Budgets', to: '/app/budgets', icon: 'i-lucide-gauge' },
  { label: 'Savings Goals', to: '/app/goals', icon: 'i-lucide-target' },
  { label: 'Recurring Payments', to: '/app/recurring', icon: 'i-lucide-repeat' },
  { label: 'Analytics', to: '/app/analytics', icon: 'i-lucide-chart-column' },
  { label: 'Settings', to: '/app/settings', icon: 'i-lucide-settings' },
] as const

export const isActivePath = (current: string, to: string) =>
  to === '/app' ? current === '/app' : current === to || current.startsWith(`${to}/`)
