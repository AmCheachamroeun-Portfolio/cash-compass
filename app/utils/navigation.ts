/** `label` is a message key. */
export const NAVIGATION = [
  { label: 'nav.overview', to: '/app', icon: 'i-lucide-layout-grid' },
  { label: 'nav.transactions', to: '/app/transactions', icon: 'i-lucide-arrow-left-right' },
  { label: 'nav.accounts', to: '/app/accounts', icon: 'i-lucide-wallet' },
  { label: 'nav.budgets', to: '/app/budgets', icon: 'i-lucide-gauge' },
  { label: 'nav.goals', to: '/app/goals', icon: 'i-lucide-target' },
  { label: 'nav.recurring', to: '/app/recurring', icon: 'i-lucide-repeat' },
  { label: 'nav.calendar', to: '/app/calendar', icon: 'i-lucide-calendar-days' },
  { label: 'nav.forecast', to: '/app/forecast', icon: 'i-lucide-trending-up' },
  { label: 'nav.analytics', to: '/app/analytics', icon: 'i-lucide-chart-column' },
  { label: 'nav.reports', to: '/app/reports', icon: 'i-lucide-file-text' },
  { label: 'nav.settings', to: '/app/settings', icon: 'i-lucide-settings' },
] as const

export const isActivePath = (current: string, to: string) =>
  to === '/app' ? current === '/app' : current === to || current.startsWith(`${to}/`)
