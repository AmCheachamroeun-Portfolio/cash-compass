// Mirrors supabase/migrations. Regenerate after schema changes with:
//   npx supabase gen types typescript --linked > shared/types/database.types.ts
// numeric columns are typed as string because the app writes them as exact decimals
// and reads them back with a ::text cast.

type Table<Row, Required extends keyof Row = never> = {
  Row: Row
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>
  Update: Partial<Row>
  Relationships: []
}
type Stamps = { created_at: string; updated_at: string }

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        { id: string; display_name: string; onboarded_at: string | null } & Stamps,
        'id'
      >
      user_preferences: Table<
        {
          user_id: string
          currency: string
          theme: string
          date_format: string
          default_monthly_budget: string | null
          muted_notifications: string[]
        } & Stamps,
        'user_id'
      >
      notification_reads: Table<
        { user_id: string; key: string; read_at: string },
        'user_id' | 'key'
      >
      accounts: Table<
        {
          id: string
          user_id: string
          name: string
          type: string
          currency: string
          initial_balance: string
          icon: string
          color: string | null
          archived_at: string | null
        } & Stamps,
        'name' | 'type' | 'currency'
      >
      categories: Table<
        {
          id: string
          user_id: string
          name: string
          kind: string
          icon: string
          color: string
          is_default: boolean
          archived_at: string | null
        } & Stamps,
        'name' | 'kind'
      >
      transactions: Table<
        {
          id: string
          user_id: string
          type: string
          account_id: string
          category_id: string | null
          amount: string
          date: string
          description: string
          notes: string
          receipt_path: string | null
          recurring_id: string | null
          occurrence_date: string | null
        } & Stamps,
        'type' | 'account_id' | 'amount' | 'date' | 'description'
      >
      transfers: Table<
        {
          transaction_id: string
          user_id: string
          destination_account_id: string
          destination_amount: string
        } & Stamps,
        'transaction_id' | 'destination_account_id' | 'destination_amount'
      >
      budgets: Table<
        {
          id: string
          user_id: string
          month: string
          category_id: string | null
          amount: string
          currency: string
        } & Stamps,
        'month' | 'amount' | 'currency'
      >
      savings_goals: Table<
        {
          id: string
          user_id: string
          name: string
          target_amount: string
          initial_amount: string
          currency: string
          target_date: string | null
          icon: string
          color: string
        } & Stamps,
        'name' | 'target_amount' | 'currency'
      >
      savings_contributions: Table<
        {
          id: string
          user_id: string
          goal_id: string
          kind: string
          amount: string
          date: string
          note: string
        } & Stamps,
        'goal_id' | 'kind' | 'amount' | 'date'
      >
      recurring_transactions: Table<
        {
          id: string
          user_id: string
          name: string
          type: string
          amount: string
          account_id: string
          category_id: string
          frequency: string
          interval_count: number
          start_date: string
          end_date: string | null
          next_date: string | null
          status: string
          is_subscription: boolean
          notes: string
        } & Stamps,
        'name' | 'type' | 'amount' | 'account_id' | 'category_id' | 'frequency' | 'start_date'
      >
      exchange_rates: Table<
        {
          id: string
          user_id: string
          base: string
          quote: string
          rate: string
          effective_date: string | null
        } & Stamps,
        'base' | 'quote' | 'rate'
      >
    }
    Views: {
      account_balances: {
        Row: { account_id: string; user_id: string; balance: string }
        Relationships: []
      }
      transaction_feed: {
        Row: {
          id: string
          user_id: string
          type: string
          account_id: string
          category_id: string | null
          amount: number
          date: string
          description: string
          notes: string
          receipt_path: string | null
          recurring_id: string | null
          occurrence_date: string | null
          created_at: string
          destination_account_id: string | null
          amount_text: string
          destination_amount_text: string | null
          search_text: string
        }
        Relationships: []
      }
    }
    Functions: {
      save_transaction: { Args: { p_id: string | null; p_data: Json }; Returns: string }
      import_transactions: { Args: { p_rows: Json }; Returns: number }
      apply_recurring: {
        Args: { p_rule: string; p_expected_next: string; p_dates: string[]; p_next: string | null }
        Returns: number
      }
      copy_budgets: { Args: { p_from: string; p_to: string }; Returns: number }
      complete_onboarding: { Args: { p_data: Json }; Returns: undefined }
      delete_own_account: { Args: Record<PropertyKey, never>; Returns: undefined }
    }
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]
