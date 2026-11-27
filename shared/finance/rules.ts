import type { AccountInput, RecurringInput, TransactionInput } from '../schemas'
import type { Account, Category, CurrencyCode, Money } from '../types/domain'
import { DomainError } from './errors'
import { currencyDecimals, fitsCurrency } from './money'

export function assertPrecision(amount: Money, currency: CurrencyCode): void {
  if (!fitsCurrency(amount, currency)) {
    const places = currencyDecimals(currency)
    throw new DomainError(
      places === 0
        ? `${currency} amounts cannot have decimals.`
        : `${currency} amounts can have at most ${places} decimal places.`,
    )
  }
}

function requireAccount(accounts: Account[], id: string, allowedArchived: string[]): Account {
  const account = accounts.find((a) => a.id === id)
  if (!account) throw new DomainError('That account could not be found.', 404)
  if (account.archivedAt && !allowedArchived.includes(id)) {
    throw new DomainError(`${account.name} is archived. Restore it to record new activity.`)
  }
  return account
}

function requireCategory(categories: Category[], id: string | null, kind: string): Category {
  const category = categories.find((c) => c.id === id)
  if (!category) throw new DomainError('That category could not be found.', 404)
  if (category.kind !== kind) {
    throw new DomainError(`Choose an ${kind} category for this ${kind}.`)
  }
  return category
}

/**
 * Cross-record rules for a transaction. Returns the input with the received amount
 * of a transfer filled in. `existingAccounts` lets old entries on archived accounts be edited.
 */
export function checkTransaction(
  input: TransactionInput,
  accounts: Account[],
  categories: Category[],
  existingAccounts: string[] = [],
): TransactionInput {
  const source = requireAccount(accounts, input.accountId, existingAccounts)
  assertPrecision(input.amount, source.currency)

  if (input.type !== 'transfer') {
    requireCategory(categories, input.categoryId, input.type)
    return input
  }

  const target = requireAccount(accounts, input.toAccountId ?? '', existingAccounts)
  if (target.id === source.id) throw new DomainError('Choose two different accounts.')
  if (source.currency === target.currency) return { ...input, toAmount: input.amount }
  if (!input.toAmount) {
    throw new DomainError(`Enter the amount received in ${target.currency}.`)
  }
  assertPrecision(input.toAmount, target.currency)
  return input
}

export function checkAccount(input: AccountInput): AccountInput {
  assertPrecision(input.initialBalance, input.currency)
  return input
}

export function checkRecurring(
  input: RecurringInput,
  accounts: Account[],
  categories: Category[],
): RecurringInput {
  const account = requireAccount(accounts, input.accountId, [])
  assertPrecision(input.amount, account.currency)
  requireCategory(categories, input.categoryId, input.type)
  return input
}
