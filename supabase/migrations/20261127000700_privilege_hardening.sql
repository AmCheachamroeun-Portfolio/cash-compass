-- Removes privileges the application never uses. Supabase grants them by default;
-- row level security already protects the data, and this is a second barrier.
-- No tables, rows or policies are changed. Safe to run more than once.

-- TRUNCATE is not subject to row level security.
revoke truncate, references, trigger on
  public.profiles, public.user_preferences, public.accounts, public.categories,
  public.recurring_transactions, public.transactions, public.transfers, public.budgets,
  public.savings_goals, public.savings_contributions, public.exchange_rates
from anon, authenticated;

-- Preferences are created and updated, and removed only with the account.
revoke delete on public.user_preferences from authenticated;

-- The read models are for reading.
revoke all on public.account_balances, public.transaction_feed from anon, authenticated;
grant select on public.account_balances, public.transaction_feed to authenticated;

-- Trigger functions run through their triggers and are never called directly.
revoke all on function
  public.touch_updated_at(),
  public.check_transfer_integrity(),
  public.lock_account_currency(),
  public.check_goal_balance()
from public, anon, authenticated;
