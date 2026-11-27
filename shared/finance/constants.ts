export const CURRENCIES = [
  { code: 'USD', name: 'US Dollar', decimals: 2 },
  { code: 'KHR', name: 'Cambodian Riel', decimals: 0 },
  { code: 'EUR', name: 'Euro', decimals: 2 },
  { code: 'GBP', name: 'British Pound', decimals: 2 },
  { code: 'JPY', name: 'Japanese Yen', decimals: 0 },
  { code: 'THB', name: 'Thai Baht', decimals: 2 },
  { code: 'SGD', name: 'Singapore Dollar', decimals: 2 },
] as const

export const CURRENCY_CODES = ['USD', 'KHR', 'EUR', 'GBP', 'JPY', 'THB', 'SGD'] as const

export const ACCOUNT_TYPES = [
  { value: 'cash', label: 'Cash', icon: 'banknote', liability: false },
  { value: 'bank', label: 'Bank account', icon: 'landmark', liability: false },
  { value: 'savings', label: 'Savings account', icon: 'piggy-bank', liability: false },
  { value: 'credit_card', label: 'Credit card', icon: 'credit-card', liability: true },
  { value: 'wallet', label: 'Digital wallet', icon: 'smartphone', liability: false },
  { value: 'other', label: 'Other', icon: 'wallet', liability: false },
] as const

export const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const

export const COLOR_KEYS = [
  'pine',
  'moss',
  'sea',
  'ocean',
  'slate',
  'plum',
  'rose',
  'clay',
  'sand',
  'stone',
] as const

export const ICON_KEYS = [
  'utensils',
  'car',
  'shopping-bag',
  'house',
  'plug',
  'clapperboard',
  'heart-pulse',
  'graduation-cap',
  'plane',
  'repeat',
  'shapes',
  'briefcase',
  'laptop',
  'store',
  'gift',
  'circle-plus',
  'banknote',
  'landmark',
  'piggy-bank',
  'credit-card',
  'smartphone',
  'wallet',
  'shield',
  'bike',
  'camera',
  'coffee',
  'dumbbell',
  'paw-print',
  'baby',
  'music',
  'book-open',
  'wrench',
  'shirt',
  'wifi',
  'fuel',
  'target',
  'umbrella',
  'gamepad-2',
  'trees',
  'receipt',
] as const

export const DATE_FORMATS = [
  { value: 'medium', label: '27 Nov 2026', pattern: 'd MMM yyyy', short: 'd MMM' },
  { value: 'dmy', label: '27/11/2026', pattern: 'dd/MM/yyyy', short: 'dd/MM' },
  { value: 'mdy', label: '11/27/2026', pattern: 'MM/dd/yyyy', short: 'MM/dd' },
  { value: 'iso', label: '2026-11-27', pattern: 'yyyy-MM-dd', short: 'MM-dd' },
] as const

export const DEFAULT_CATEGORIES = [
  { kind: 'expense', name: 'Food and dining', icon: 'utensils', color: 'clay' },
  { kind: 'expense', name: 'Transportation', icon: 'car', color: 'ocean' },
  { kind: 'expense', name: 'Shopping', icon: 'shopping-bag', color: 'plum' },
  { kind: 'expense', name: 'Housing', icon: 'house', color: 'pine' },
  { kind: 'expense', name: 'Utilities', icon: 'plug', color: 'sand' },
  { kind: 'expense', name: 'Entertainment', icon: 'clapperboard', color: 'rose' },
  { kind: 'expense', name: 'Healthcare', icon: 'heart-pulse', color: 'sea' },
  { kind: 'expense', name: 'Education', icon: 'graduation-cap', color: 'slate' },
  { kind: 'expense', name: 'Travel', icon: 'plane', color: 'moss' },
  { kind: 'expense', name: 'Subscriptions', icon: 'repeat', color: 'stone' },
  { kind: 'expense', name: 'Other', icon: 'shapes', color: 'stone' },
  { kind: 'income', name: 'Salary', icon: 'briefcase', color: 'pine' },
  { kind: 'income', name: 'Freelance income', icon: 'laptop', color: 'sea' },
  { kind: 'income', name: 'Business income', icon: 'store', color: 'ocean' },
  { kind: 'income', name: 'Gifts', icon: 'gift', color: 'rose' },
  { kind: 'income', name: 'Other income', icon: 'circle-plus', color: 'stone' },
] as const

export const BUDGET_WARNING_RATIO = 0.8
export const MAX_RECEIPT_BYTES = 4 * 1024 * 1024
export const MAX_DEMO_RECEIPT_BYTES = 400 * 1024
export const RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const
export const MAX_IMPORT_ROWS = 2000
export const MAX_RECURRING_PER_RUN = 400

/** Groups of in-app notices that can each be switched off. */
export const NOTIFICATION_CATEGORIES = ['payments', 'budgets', 'goals', 'cashFlow'] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]
export const MAX_NOTIFICATION_KEYS = 200
export const NOTIFICATION_KEY_PATTERN =
  /^(payment|subscription|budget|goal-done|goal-due|goal-late|negative):[A-Za-z0-9.:-]{1,140}$/
