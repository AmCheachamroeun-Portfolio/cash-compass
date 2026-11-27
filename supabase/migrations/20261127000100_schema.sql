-- CashCompass schema.
--
-- Conventions
--   * Every user-owned row carries user_id, and relationships use composite
--     foreign keys (id, user_id) so a row can never point at someone else's data.
--   * Money is numeric(19,4). Balances and goal totals are always derived, never stored.
--   * Foreign keys use NO ACTION (checked at end of statement) so that deleting a
--     user can cascade through the whole graph.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  currency text not null default 'USD'
    check (currency in ('USD','KHR','EUR','GBP','JPY','THB','SGD')),
  theme text not null default 'system' check (theme in ('system','light','dark')),
  date_format text not null default 'medium' check (date_format in ('medium','dmy','mdy','iso')),
  default_monthly_budget numeric(19,4) check (default_monthly_budget > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  type text not null check (type in ('cash','bank','savings','credit_card','wallet','other')),
  currency text not null check (currency in ('USD','KHR','EUR','GBP','JPY','THB','SGD')),
  initial_balance numeric(19,4) not null default 0,
  icon text not null default 'wallet' check (char_length(icon) <= 40),
  color text check (char_length(color) <= 20),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index accounts_name_key on public.accounts (user_id, lower(btrim(name)));

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  kind text not null check (kind in ('income','expense')),
  icon text not null default 'shapes' check (char_length(icon) <= 40),
  color text not null default 'stone' check (char_length(color) <= 20),
  is_default boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (id, user_id, kind)
);
create unique index categories_name_key
  on public.categories (user_id, kind, lower(btrim(name))) where archived_at is null;

create table public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  type text not null check (type in ('income','expense')),
  amount numeric(19,4) not null check (amount > 0),
  account_id uuid not null,
  category_id uuid not null,
  frequency text not null check (frequency in ('daily','weekly','monthly','yearly')),
  interval_count smallint not null default 1 check (interval_count between 1 and 52),
  start_date date not null,
  end_date date check (end_date >= start_date),
  next_date date,
  status text not null default 'active' check (status in ('active','paused')),
  is_subscription boolean not null default false,
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (account_id, user_id) references public.accounts (id, user_id),
  foreign key (category_id, user_id, type) references public.categories (id, user_id, kind)
);
create index recurring_user_next_idx on public.recurring_transactions (user_id, status, next_date);
create index recurring_account_idx on public.recurring_transactions (account_id);
create index recurring_category_idx on public.recurring_transactions (category_id);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  type text not null check (type in ('income','expense','transfer')),
  account_id uuid not null,
  category_id uuid,
  amount numeric(19,4) not null check (amount > 0),
  date date not null check (date between '1970-01-01' and '2100-12-31'),
  description text not null check (char_length(btrim(description)) between 1 and 120),
  notes text not null default '' check (char_length(notes) <= 1000),
  -- Receipts live in a private bucket under the owner's folder.
  receipt_path text check (receipt_path is null or starts_with(receipt_path, user_id::text || '/')),
  recurring_id uuid,
  occurrence_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check ((type = 'transfer') = (category_id is null)),
  foreign key (account_id, user_id) references public.accounts (id, user_id),
  foreign key (category_id, user_id, type) references public.categories (id, user_id, kind),
  foreign key (recurring_id, user_id) references public.recurring_transactions (id, user_id)
    on delete set null (recurring_id)
);
create index transactions_user_date_idx on public.transactions (user_id, date desc, created_at desc);
create index transactions_user_amount_idx on public.transactions (user_id, amount);
create index transactions_account_idx on public.transactions (account_id, date);
create index transactions_category_idx on public.transactions (category_id, date);
-- Guarantees a scheduled occurrence is recorded at most once.
create unique index transactions_occurrence_key
  on public.transactions (recurring_id, occurrence_date) where recurring_id is not null;

-- The receiving side of a transfer. The transaction row holds the source, amount and date,
-- so a transfer is a single financial record rather than two mirrored ones.
create table public.transfers (
  transaction_id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  destination_account_id uuid not null,
  destination_amount numeric(19,4) not null check (destination_amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (transaction_id, user_id) references public.transactions (id, user_id) on delete cascade,
  foreign key (destination_account_id, user_id) references public.accounts (id, user_id)
);
create index transfers_destination_idx on public.transfers (destination_account_id);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  category_id uuid,
  category_kind text generated always as ('expense') stored,
  amount numeric(19,4) not null check (amount > 0),
  currency text not null check (currency in ('USD','KHR','EUR','GBP','JPY','THB','SGD')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique nulls not distinct (user_id, month, category_id),
  foreign key (category_id, user_id, category_kind) references public.categories (id, user_id, kind)
);
create index budgets_category_idx on public.budgets (category_id);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  target_amount numeric(19,4) not null check (target_amount > 0),
  initial_amount numeric(19,4) not null default 0 check (initial_amount >= 0),
  currency text not null check (currency in ('USD','KHR','EUR','GBP','JPY','THB','SGD')),
  target_date date,
  icon text not null default 'target' check (char_length(icon) <= 40),
  color text not null default 'pine' check (char_length(color) <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index savings_goals_user_idx on public.savings_goals (user_id);

-- Allocations of money already held. They never create transactions,
-- so savings are not counted as expenses or counted twice.
create table public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  goal_id uuid not null,
  kind text not null check (kind in ('contribution','withdrawal')),
  amount numeric(19,4) not null check (amount > 0),
  date date not null,
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade
);
create index contributions_goal_idx on public.savings_contributions (goal_id);
create index contributions_user_date_idx on public.savings_contributions (user_id, date);

create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  base text not null check (base in ('USD','KHR','EUR','GBP','JPY','THB','SGD')),
  quote text not null check (quote in ('USD','KHR','EUR','GBP','JPY','THB','SGD')),
  rate numeric(24,10) not null check (rate > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (base <> quote)
);
-- One rate per currency pair, whichever direction it was entered in.
create unique index exchange_rates_pair_key
  on public.exchange_rates (user_id, least(base, quote), greatest(base, quote));

-- Integrity triggers -------------------------------------------------------

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','user_preferences','accounts','categories',
    'recurring_transactions','transactions','transfers','budgets','savings_goals',
    'savings_contributions','exchange_rates']
  loop
    execute format('create trigger touch_updated_at before update on public.%I
      for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- Checked at commit, so a transaction and its transfer row can be written together.
create function public.check_transfer_integrity() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_id uuid;
  v_tx record;
  v_leg record;
  v_source text;
  v_target text;
begin
  if tg_table_name = 'transactions' then
    v_id := new.id;
  elsif tg_op = 'DELETE' then
    v_id := old.transaction_id;
  else
    v_id := new.transaction_id;
  end if;

  select * into v_tx from public.transactions where id = v_id;
  if not found then return null; end if;
  select * into v_leg from public.transfers where transaction_id = v_id;

  if v_tx.type <> 'transfer' then
    if v_leg.transaction_id is not null then
      raise exception 'Only transfers can have a destination account' using errcode = '23514';
    end if;
    return null;
  end if;

  if v_leg.transaction_id is null then
    raise exception 'A transfer needs a destination account' using errcode = '23514';
  end if;
  if v_leg.destination_account_id = v_tx.account_id then
    raise exception 'A transfer needs two different accounts' using errcode = '23514';
  end if;
  select currency into v_source from public.accounts where id = v_tx.account_id;
  select currency into v_target from public.accounts where id = v_leg.destination_account_id;
  if v_source = v_target and v_leg.destination_amount <> v_tx.amount then
    raise exception 'Same-currency transfers must receive the amount sent' using errcode = '23514';
  end if;
  return null;
end $$;

create constraint trigger transactions_transfer_integrity
  after insert or update on public.transactions
  deferrable initially deferred
  for each row execute function public.check_transfer_integrity();
create constraint trigger transfers_integrity
  after insert or update or delete on public.transfers
  deferrable initially deferred
  for each row execute function public.check_transfer_integrity();

create function public.lock_account_currency() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.currency <> old.currency and (
    exists (select 1 from public.transactions where account_id = old.id) or
    exists (select 1 from public.transfers where destination_account_id = old.id)
  ) then
    raise exception 'The currency cannot change once an account has transactions'
      using errcode = '23514';
  end if;
  return new;
end $$;
create trigger accounts_lock_currency before update of currency on public.accounts
  for each row execute function public.lock_account_currency();

-- A goal can never hold less than nothing. The goal row is locked so that two
-- simultaneous withdrawals cannot both pass the check.
create function public.check_goal_balance() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_goal uuid;
  v_initial numeric;
  v_currency_changed boolean := false;
begin
  if tg_table_name = 'savings_goals' then
    v_goal := new.id;
    v_currency_changed := new.currency <> old.currency;
  elsif tg_op = 'DELETE' then
    v_goal := old.goal_id;
  else
    v_goal := new.goal_id;
  end if;

  select initial_amount into v_initial from public.savings_goals
    where id = v_goal for no key update;
  if not found then return null; end if;

  if v_currency_changed and exists (select 1 from public.savings_contributions where goal_id = v_goal) then
    raise exception 'The currency cannot change once a goal has contributions' using errcode = '23514';
  end if;

  if v_initial + coalesce((
    select sum(case when kind = 'contribution' then amount else -amount end)
    from public.savings_contributions where goal_id = v_goal), 0) < 0 then
    raise exception 'A withdrawal cannot be larger than the amount saved' using errcode = '23514';
  end if;
  return null;
end $$;

create trigger contributions_goal_balance
  after insert or update or delete on public.savings_contributions
  for each row execute function public.check_goal_balance();
create trigger goals_balance
  after update of initial_amount, currency on public.savings_goals
  for each row execute function public.check_goal_balance();

-- New accounts --------------------------------------------------------------

create function public.seed_user(p_user uuid, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
    values (p_user, left(coalesce(p_name, ''), 60)) on conflict (id) do nothing;
  insert into public.user_preferences (user_id) values (p_user) on conflict (user_id) do nothing;
  if exists (select 1 from public.categories where user_id = p_user) then return; end if;
  insert into public.categories (user_id, kind, name, icon, color, is_default)
  select p_user, c.kind, c.name, c.icon, c.color, true
  from (values
    ('expense','Food and dining','utensils','clay'),
    ('expense','Transportation','car','ocean'),
    ('expense','Shopping','shopping-bag','plum'),
    ('expense','Housing','house','pine'),
    ('expense','Utilities','plug','sand'),
    ('expense','Entertainment','clapperboard','rose'),
    ('expense','Healthcare','heart-pulse','sea'),
    ('expense','Education','graduation-cap','slate'),
    ('expense','Travel','plane','moss'),
    ('expense','Subscriptions','repeat','stone'),
    ('expense','Other','shapes','stone'),
    ('income','Salary','briefcase','pine'),
    ('income','Freelance income','laptop','sea'),
    ('income','Business income','store','ocean'),
    ('income','Gifts','gift','rose'),
    ('income','Other income','circle-plus','stone')
  ) as c(kind, name, icon, color);
end $$;
revoke all on function public.seed_user(uuid, text) from public, anon, authenticated;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_user(new.id, new.raw_user_meta_data ->> 'display_name');
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill anyone who signed up before this migration ran.
select public.seed_user(id, raw_user_meta_data ->> 'display_name') from auth.users;

-- Read models ---------------------------------------------------------------
-- security_invoker keeps row level security in force for the caller.
-- *_text columns return exact decimals to JavaScript.

create view public.account_balances with (security_invoker = true) as
select
  a.id as account_id,
  a.user_id,
  (a.initial_balance
    + coalesce((select sum(case when t.type = 'income' then t.amount else -t.amount end)
                from public.transactions t where t.account_id = a.id), 0)
    + coalesce((select sum(l.destination_amount)
                from public.transfers l where l.destination_account_id = a.id), 0)
  )::text as balance
from public.accounts a;

create view public.transaction_feed with (security_invoker = true) as
select
  t.id, t.user_id, t.type, t.account_id, t.category_id, t.amount, t.date,
  t.description, t.notes, t.receipt_path, t.recurring_id, t.occurrence_date, t.created_at,
  l.destination_account_id,
  t.amount::text as amount_text,
  l.destination_amount::text as destination_amount_text,
  lower(t.description || ' ' || t.notes) as search_text
from public.transactions t
left join public.transfers l on l.transaction_id = t.id;
