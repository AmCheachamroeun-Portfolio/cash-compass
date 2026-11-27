-- Behavioural checks for constraints, row level security and atomic functions.
\set ON_ERROR_STOP on
\set QUIET on

create schema t;
grant usage on schema t to authenticated, anon;

create function t.ok(condition boolean, label text) returns void language plpgsql as $$
begin
  if condition is not true then raise exception 'FAILED: %', label; end if;
  raise notice 'ok - %', label;
end $$;

-- Runs a statement that must be rejected.
create function t.rejects(statement text, label text) returns void language plpgsql as $$
begin
  begin
    execute statement;
    set constraints all immediate;
  exception when others then
    set constraints all deferred;
    raise notice 'ok - % (%)', label, sqlstate;
    return;
  end;
  raise exception 'FAILED (was accepted): %', label;
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@example.com', '{"display_name":"Ada"}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@example.com', '{}');

select t.ok((select count(*) from public.categories where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') = 16,
  'new users receive default categories');

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';

select public.complete_onboarding('{"displayName":"Ada","currency":"USD","monthlyBudget":"1500","month":"2026-11",
  "account":{"name":"Bank","type":"bank","currency":"USD","initialBalance":"1000","icon":"landmark","color":"pine"}}');
select t.ok((select onboarded_at is not null from public.profiles), 'onboarding completes atomically');
select t.rejects($q$select public.complete_onboarding('{"displayName":"x","currency":"USD","month":"2026-11",
  "account":{"name":"Z","type":"bank","currency":"USD","initialBalance":"0","icon":"landmark"}}')$q$,
  'onboarding cannot run twice');

insert into public.accounts (id, name, type, currency, initial_balance) values
  ('aaaaaaaa-1111-4000-8000-000000000001', 'Savings', 'savings', 'USD', 0),
  ('aaaaaaaa-1111-4000-8000-000000000002', 'Riel', 'wallet', 'KHR', 0);

create temp table ids on commit preserve rows as
select
  (select id from public.accounts where name = 'Bank') as bank,
  'aaaaaaaa-1111-4000-8000-000000000001'::uuid as savings,
  'aaaaaaaa-1111-4000-8000-000000000002'::uuid as riel,
  (select id from public.categories where name = 'Salary') as salary,
  (select id from public.categories where name = 'Food and dining') as food;
grant select on ids to authenticated;

select public.save_transaction(null, jsonb_build_object('type','income','accountId',bank,'categoryId',salary,
  'amount','2000.10','date','2026-11-01','description','Pay')) from ids;
select public.save_transaction(null, jsonb_build_object('type','expense','accountId',bank,'categoryId',food,
  'amount','0.20','date','2026-11-02','description','Gum')) from ids;
select public.save_transaction(null, jsonb_build_object('type','transfer','accountId',bank,
  'toAccountId',savings,'amount','500','date','2026-11-03','description','Save')) from ids;

select t.ok((select balance::numeric = 2499.90 from public.account_balances, ids where account_id = bank),
  'balances include income, expense and outgoing transfer exactly');
select t.ok((select balance::numeric = 500 from public.account_balances, ids where account_id = savings),
  'destination receives the transfer');

select t.rejects(format($q$select public.save_transaction(null, '{"type":"transfer","accountId":"%s",
  "toAccountId":"%s","amount":"5","date":"2026-11-03","description":"x"}')$q$, bank, bank),
  'transfer to the same account') from ids;
select t.rejects(format($q$select public.save_transaction(null, '{"type":"transfer","accountId":"%s",
  "toAccountId":"%s","amount":"5","toAmount":"6","date":"2026-11-03","description":"x"}')$q$, bank, savings),
  'same-currency transfer with a different received amount') from ids;
select t.rejects(format($q$insert into public.transactions (type, account_id, amount, date, description)
  values ('transfer', '%s', 5, '2026-11-03', 'orphan')$q$, bank), 'transfer without a destination') from ids;
select t.rejects(format($q$select public.save_transaction(null, '{"type":"expense","accountId":"%s",
  "categoryId":"%s","amount":"5","date":"2026-11-03","description":"x"}')$q$, bank, salary),
  'income category on an expense') from ids;
select t.rejects(format($q$select public.save_transaction(null, '{"type":"expense","accountId":"%s",
  "categoryId":"%s","amount":"-5","date":"2026-11-03","description":"x"}')$q$, bank, food),
  'negative amount') from ids;
select t.rejects(format($q$update public.accounts set currency = 'EUR' where id = '%s'$q$, bank),
  'currency change on a used account') from ids;
select t.rejects(format($q$delete from public.accounts where id = '%s'$q$, bank),
  'deleting an account with history') from ids;

-- Editing a transfer into an expense removes its destination.
select public.save_transaction((select id from public.transactions where description = 'Save'),
  jsonb_build_object('type','expense','accountId',bank,'categoryId',food,'amount','500',
  'date','2026-11-03','description','Save')) from ids;
select t.ok((select count(*) = 0 from public.transfers), 'changing type removes the transfer leg');

-- Import is all or nothing.
select t.rejects(format($q$select public.import_transactions('[
  {"type":"expense","accountId":"%1$s","categoryId":"%2$s","amount":"1","date":"2026-11-04","description":"good"},
  {"type":"expense","accountId":"%1$s","categoryId":"%2$s","amount":"0","date":"2026-11-04","description":"bad"}]')$q$,
  bank, food), 'import with one bad row') from ids;
select t.ok((select count(*) = 0 from public.transactions where description = 'good'), 'failed import leaves nothing behind');

-- Recurring generation is idempotent.
insert into public.recurring_transactions (id, name, type, amount, account_id, category_id, frequency, start_date, next_date)
select 'aaaaaaaa-2222-4000-8000-000000000001', 'Rent', 'expense', 100, bank, food, 'monthly', '2026-09-01', '2026-09-01' from ids;
select t.ok(public.apply_recurring('aaaaaaaa-2222-4000-8000-000000000001', '2026-09-01',
  array['2026-09-01','2026-10-01','2026-11-01']::date[], '2026-12-01') = 3, 'due occurrences recorded');
select t.ok(public.apply_recurring('aaaaaaaa-2222-4000-8000-000000000001', '2026-09-01',
  array['2026-09-01','2026-10-01']::date[], '2026-12-01') = 0, 'stale second run records nothing');
update public.recurring_transactions set next_date = '2026-09-01';
select t.ok(public.apply_recurring('aaaaaaaa-2222-4000-8000-000000000001', '2026-09-01',
  array['2026-09-01','2026-10-01']::date[], '2026-12-01') = 0, 'unique index blocks duplicates');
delete from public.recurring_transactions;
select t.ok((select count(*) = 3 from public.transactions where description = 'Rent' and recurring_id is null),
  'deleting a schedule keeps its history');

-- Savings.
insert into public.savings_goals (id, name, target_amount, initial_amount, currency)
values ('aaaaaaaa-3333-4000-8000-000000000001', 'Trip', 100, 10, 'USD');
insert into public.savings_contributions (goal_id, kind, amount, date)
values ('aaaaaaaa-3333-4000-8000-000000000001', 'withdrawal', 10, '2026-11-01');
select t.rejects($q$insert into public.savings_contributions (goal_id, kind, amount, date)
  values ('aaaaaaaa-3333-4000-8000-000000000001', 'withdrawal', 0.01, '2026-11-01')$q$, 'overdrawing a goal');
select t.rejects($q$update public.savings_goals set initial_amount = 0$q$, 'lowering a goal below its withdrawals');

-- Budgets.
select t.rejects($q$insert into public.budgets (month, amount, currency) values ('2026-11-01', 1, 'USD')$q$,
  'second overall budget for a month');
select t.rejects(format($q$insert into public.budgets (month, category_id, amount, currency)
  values ('2026-11-01', '%s', 1, 'USD')$q$, salary), 'budget on an income category') from ids;
select t.ok(public.copy_budgets('2026-11-01', '2026-12-01') = 1, 'budgets copy forward');
select t.ok(public.copy_budgets('2026-11-01', '2026-12-01') = 0, 'copying again changes nothing');

select t.rejects($q$insert into public.exchange_rates (base, quote, rate) values ('USD','KHR',4100), ('KHR','USD',0.0002)$q$,
  'two rates for one currency pair');
insert into public.exchange_rates (base, quote, rate, effective_date)
  values ('USD','KHR',4100,null), ('USD','KHR',4150,'2026-06-01'), ('KHR','USD',0.00024,'2026-09-01');
select t.ok((select count(*) = 3 from public.exchange_rates), 'one pair keeps rates for different start dates');
select t.rejects($q$insert into public.exchange_rates (base, quote, rate, effective_date)
  values ('KHR','USD',0.0002,'2026-06-01')$q$, 'two rates for one pair starting the same day');
select t.rejects('truncate public.transactions cascade', 'truncating, which would bypass row level security');
select t.rejects('delete from public.user_preferences', 'deleting preferences on their own');
select t.ok(not has_table_privilege('authenticated', 'public.transaction_feed', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.account_balances', 'DELETE'), 'read models are read only');

-- Notifications: read state and switched-off groups.
insert into public.notification_reads (key) values ('budget:one:exceeded'), ('goal-done:two:100');
insert into public.notification_reads (key) values ('budget:one:exceeded') on conflict do nothing;
select t.ok((select count(*) = 2 from public.notification_reads), 'marking read twice keeps one row');
select t.rejects($q$insert into public.notification_reads (key) values ('x')$q$, 'unreasonably short notice key');
select t.rejects($q$update public.notification_reads set key = 'budget:two:exceeded'$q$, 'rewriting read history');
update public.user_preferences set muted_notifications = array['budgets'];
select t.rejects($q$update public.user_preferences set muted_notifications = array['everything']$q$,
  'unknown notification group');

-- A schedule left due, to show another person cannot run it.
insert into public.recurring_transactions (id, name, type, amount, account_id, category_id, frequency, start_date, next_date)
select 'aaaaaaaa-2222-4000-8000-000000000002', 'Net', 'expense', 5, bank, food, 'monthly', '2026-11-01', '2026-11-01' from ids;

select t.rejects($q$update public.transactions set receipt_path = 'someone-else/file.png'$q$, 'receipt outside own folder');
insert into storage.objects (bucket_id, name) values ('receipts', 'aaaaaaaa-0000-4000-8000-000000000001/r.png');
select t.rejects($q$insert into storage.objects (bucket_id, name)
  values ('receipts', 'bbbbbbbb-0000-4000-8000-000000000002/r.png')$q$, 'upload into another folder');

-- Isolation: a second person.
set request.jwt.claim.sub = 'bbbbbbbb-0000-4000-8000-000000000002';
select t.ok((select count(*) = 0 from public.transactions), 'other user sees no transactions');
select t.ok((select count(*) = 0 from public.accounts), 'other user sees no accounts');
select t.ok((select count(*) = 0 from public.transaction_feed), 'feed view enforces row level security');
select t.ok((select count(*) = 0 from public.account_balances), 'balance view enforces row level security');
select t.ok((select count(*) = 1 from public.profiles), 'other user sees only own profile');
select t.ok((select count(*) = 0 from storage.objects), 'other user sees no receipts');
select t.ok((select count(*) = 0 from public.exchange_rates), 'other user sees no exchange rates');
select t.ok((select count(*) = 0 from public.notification_reads), 'other user sees no read notices');
select t.rejects($q$insert into public.notification_reads (user_id, key)
  values ('aaaaaaaa-0000-4000-8000-000000000001', 'budget:planted:exceeded')$q$,
  'marking someone else''s notice');
delete from public.notification_reads;
select t.ok(public.apply_recurring('aaaaaaaa-2222-4000-8000-000000000002', '2026-11-01',
  array['2026-11-01']::date[], '2026-12-01') = 0, 'other user cannot run a schedule');
select t.rejects(format($q$select public.save_transaction(null, '{"type":"expense","accountId":"%s",
  "categoryId":"%s","amount":"5","date":"2026-11-03","description":"x"}')$q$, bank, food),
  'writing against another user''s account') from ids;
select t.rejects($q$insert into public.accounts (user_id, name, type, currency)
  values ('aaaaaaaa-0000-4000-8000-000000000001', 'Planted', 'cash', 'USD')$q$, 'planting a row for someone else');
update public.transactions set amount = 1;
delete from public.savings_goals;
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select t.ok((select count(*) = 1 from public.savings_goals) and not exists (select 1 from public.transactions where amount = 1),
  'other user cannot change or delete');
select t.ok((select count(*) = 2 from public.notification_reads), 'other user cannot clear read notices');

set role anon;
set request.jwt.claim.sub = '';
select t.rejects('select * from public.transactions', 'anonymous read');
select t.rejects('select public.delete_own_account()', 'anonymous account deletion');

-- Account deletion cascades through everything.
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-4000-8000-000000000001';
select public.delete_own_account();
reset role;
select t.ok((select count(*) = 0 from public.notification_reads), 'read notices go with the account');
select t.ok((select count(*) = 0 from public.transactions) and (select count(*) = 0 from public.accounts)
  and (select count(*) = 1 from public.profiles) and (select count(*) = 1 from auth.users),
  'deleting an account removes all of its data and nothing else');

-- Every public table has row level security enabled.
select t.ok(not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), 'RLS enabled on every table');
