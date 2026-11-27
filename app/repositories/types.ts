import type {
  AccountInput,
  BudgetInput,
  CategoryInput,
  ContributionInput,
  GoalInput,
  MutedNotificationsInput,
  NotificationReadInput,
  OnboardingInput,
  PreferencesInput,
  ProfileInput,
  RateInput,
  RecurringInput,
  TransactionInput,
} from '#shared/schemas'
import type {
  ISODate,
  Page,
  RecurringRule,
  Transaction,
  TransactionQuery,
  Workspace,
} from '#shared/types/domain'

/**
 * The single data boundary of the app. Demo mode (browser storage) and account
 * mode (Nitro API over Supabase) both implement it, so screens never know which
 * one they are using.
 */
export interface FinanceRepository {
  getWorkspace(): Promise<Workspace>
  /** Every transaction dated on or after `from`; the basis for all analytics. */
  getLedger(from: ISODate): Promise<Transaction[]>
  listTransactions(query: TransactionQuery): Promise<Page<Transaction>>
  exportTransactions(query: Partial<TransactionQuery>): Promise<Transaction[]>

  saveTransaction(input: TransactionInput, id?: string): Promise<void>
  deleteTransaction(id: string): Promise<void>
  importTransactions(rows: TransactionInput[]): Promise<number>

  saveAccount(input: AccountInput, id?: string): Promise<void>
  setAccountArchived(id: string, archived: boolean): Promise<void>
  deleteAccount(id: string): Promise<void>

  saveCategory(input: CategoryInput, id?: string): Promise<void>
  setCategoryArchived(id: string, archived: boolean): Promise<void>

  saveBudget(input: BudgetInput): Promise<void>
  deleteBudget(id: string): Promise<void>
  copyBudgets(from: string, to: string): Promise<number>

  saveGoal(input: GoalInput, id?: string): Promise<void>
  deleteGoal(id: string): Promise<void>
  addContribution(input: ContributionInput): Promise<void>
  deleteContribution(id: string): Promise<void>

  saveRecurring(input: RecurringInput, id?: string): Promise<void>
  setRecurringStatus(id: string, status: RecurringRule['status'], today: ISODate): Promise<void>
  deleteRecurring(id: string): Promise<void>
  processRecurring(today: ISODate): Promise<number>

  setNotificationsRead(input: NotificationReadInput): Promise<void>
  setMutedNotifications(input: MutedNotificationsInput): Promise<void>

  saveRate(input: RateInput, id?: string): Promise<void>
  deleteRate(id: string): Promise<void>
  updateProfile(input: ProfileInput): Promise<void>
  updatePreferences(input: PreferencesInput): Promise<void>
  completeOnboarding(input: OnboardingInput): Promise<void>

  /** Returns the value to store in `receiptPath`. */
  uploadReceipt(file: File): Promise<string>
  getReceiptUrl(path: string): Promise<string>
  /** Discards an upload that was never attached to a transaction. */
  discardReceipt(path: string): Promise<void>
}
