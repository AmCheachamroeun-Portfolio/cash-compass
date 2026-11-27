-- Row level security: signed-in people reach only their own rows; anonymous
-- visitors reach nothing.

do $$
declare t text;
begin
  foreach t in array array['accounts','categories','recurring_transactions','transactions',
    'transfers','budgets','savings_goals','savings_contributions','exchange_rates']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Owner has access" on public.%I for all to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id)', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy "Owner can read" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy "Owner can update" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
revoke all on public.profiles from anon, authenticated;
grant select, update (display_name, onboarded_at) on public.profiles to authenticated;

alter table public.user_preferences enable row level security;
create policy "Owner has access" on public.user_preferences for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.user_preferences from anon;
grant select, insert, update on public.user_preferences to authenticated;

revoke all on public.account_balances, public.transaction_feed from anon;
grant select on public.account_balances, public.transaction_feed to authenticated;
