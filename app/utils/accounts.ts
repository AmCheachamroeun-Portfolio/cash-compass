import { isLiability } from '#shared/finance/ledger'
import type { AccountInput } from '#shared/schemas'
import type { Account, AccountType, ColorKey, CurrencyCode } from '#shared/types/domain'

export interface AccountDraft {
  name: string
  type: AccountType
  currency: CurrencyCode
  /** As typed: for credit cards this is the amount owed. */
  balance: string
  icon: AccountInput['icon']
  color: ColorKey
}

export function accountDraft(currency: CurrencyCode, account?: Account): AccountDraft {
  if (!account) {
    return { name: '', type: 'bank', currency, balance: '0', icon: 'landmark', color: 'pine' }
  }
  return {
    name: account.name,
    type: account.type,
    currency: account.currency,
    balance: isLiability(account) ? flipSign(account.initialBalance) : account.initialBalance,
    icon: account.icon as AccountInput['icon'],
    color: account.color ?? 'stone',
  }
}

const flipSign = (value: string): string => {
  const text = value.trim()
  if (!/[1-9]/.test(text)) return '0'
  return text.startsWith('-') ? text.slice(1) : `-${text}`
}

/** Converts what was typed into the signed balance that is stored. */
export function accountPayload({ balance, ...draft }: AccountDraft) {
  const typed = balance.trim() || '0'
  return { ...draft, initialBalance: isLiability(draft) ? flipSign(typed) : typed }
}
