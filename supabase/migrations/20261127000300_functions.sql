-- Operations that must succeed or fail as a whole. All run with the caller's
-- permissions (security invoker) except account deletion, which is explained below.

create function public.save_transaction(p_id uuid, p_data jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid;
  v_user uuid := auth.uid();
  v_type text := p_data ->> 'type';
begin
  if v_user is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;

  if p_id is null then
    insert into public.transactions
      (user_id, type, account_id, category_id, amount, date, description, notes, receipt_path)
    values (
      v_user, v_type, (p_data ->> 'accountId')::uuid, (p_data ->> 'categoryId')::uuid,
      (p_data ->> 'amount')::numeric, (p_data ->> 'date')::date, p_data ->> 'description',
      coalesce(p_data ->> 'notes', ''), p_data ->> 'receiptPath')
    returning id into v_id;
  else
    update public.transactions set
      type = v_type,
      account_id = (p_data ->> 'accountId')::uuid,
      category_id = (p_data ->> 'categoryId')::uuid,
      amount = (p_data ->> 'amount')::numeric,
      date = (p_data ->> 'date')::date,
      description = p_data ->> 'description',
      notes = coalesce(p_data ->> 'notes', ''),
      receipt_path = p_data ->> 'receiptPath'
    where id = p_id and user_id = v_user
    returning id into v_id;
    if v_id is null then
      raise exception 'Transaction not found' using errcode = 'P0002';
    end if;
    delete from public.transfers where transaction_id = v_id;
  end if;

  if v_type = 'transfer' then
    insert into public.transfers (transaction_id, user_id, destination_account_id, destination_amount)
    values (v_id, v_user, (p_data ->> 'toAccountId')::uuid,
      coalesce(p_data ->> 'toAmount', p_data ->> 'amount')::numeric);
  end if;
  return v_id;
end $$;

create function public.import_transactions(p_rows jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_row jsonb;
  v_count integer := 0;
begin
  if jsonb_array_length(p_rows) > 2000 then
    raise exception 'Too many rows' using errcode = '23514';
  end if;
  for v_row in select value from jsonb_array_elements(p_rows) loop
    perform public.save_transaction(null, v_row);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- Records due occurrences calculated by the server. The rule is locked and its
-- next_date compared, so concurrent runs cannot record anything twice; the unique
-- index on (recurring_id, occurrence_date) is the final guarantee.
create function public.apply_recurring(
  p_rule uuid, p_expected_next date, p_dates date[], p_next date
) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  v_rule public.recurring_transactions%rowtype;
  v_count integer;
begin
  if coalesce(array_length(p_dates, 1), 0) > 400 then
    raise exception 'Too many occurrences' using errcode = '23514';
  end if;
  select * into v_rule from public.recurring_transactions where id = p_rule for update;
  if not found or v_rule.status <> 'active' or v_rule.next_date is distinct from p_expected_next then
    return 0;
  end if;

  insert into public.transactions
    (user_id, type, account_id, category_id, amount, date, description, notes,
     recurring_id, occurrence_date)
  select v_rule.user_id, v_rule.type, v_rule.account_id, v_rule.category_id, v_rule.amount,
    d, v_rule.name, v_rule.notes, v_rule.id, d
  from unnest(p_dates) as d
  where d >= v_rule.start_date and (v_rule.end_date is null or d <= v_rule.end_date)
  on conflict (recurring_id, occurrence_date) where recurring_id is not null do nothing;
  get diagnostics v_count = row_count;

  update public.recurring_transactions set next_date = p_next where id = p_rule;
  return v_count;
end $$;

create function public.copy_budgets(p_from date, p_to date) returns integer
language plpgsql security invoker set search_path = '' as $$
declare v_count integer;
begin
  insert into public.budgets (user_id, month, category_id, amount, currency)
  select b.user_id, p_to, b.category_id, b.amount, b.currency
  from public.budgets b
  left join public.categories c on c.id = b.category_id
  where b.user_id = auth.uid() and b.month = p_from and c.archived_at is null
  on conflict (user_id, month, category_id) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create function public.complete_onboarding(p_data jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_account jsonb := p_data -> 'account';
  v_budget numeric := (p_data ->> 'monthlyBudget')::numeric;
begin
  update public.profiles
    set display_name = p_data ->> 'displayName', onboarded_at = now()
    where id = v_user and onboarded_at is null;
  if not found then
    raise exception 'Onboarding is already complete' using errcode = '23505';
  end if;

  insert into public.user_preferences (user_id, currency, default_monthly_budget)
    values (v_user, p_data ->> 'currency', v_budget)
  on conflict (user_id) do update
    set currency = excluded.currency, default_monthly_budget = excluded.default_monthly_budget;

  insert into public.accounts (user_id, name, type, currency, initial_balance, icon, color)
  values (v_user, v_account ->> 'name', v_account ->> 'type', v_account ->> 'currency',
    (v_account ->> 'initialBalance')::numeric, v_account ->> 'icon', v_account ->> 'color');

  if v_budget is not null then
    insert into public.budgets (user_id, month, category_id, amount, currency)
    values (v_user, ((p_data ->> 'month') || '-01')::date, null, v_budget, p_data ->> 'currency')
    on conflict (user_id, month, category_id) do update
      set amount = excluded.amount, currency = excluded.currency;
  end if;
end $$;

-- Deletes the caller's own sign-in record; every owned row cascades from it.
-- security definer is required to touch auth.users and avoids shipping a
-- service-role key. It takes no arguments, so it can only act on the caller.
create function public.delete_own_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

revoke all on function
  public.save_transaction(uuid, jsonb),
  public.import_transactions(jsonb),
  public.apply_recurring(uuid, date, date[], date),
  public.copy_budgets(date, date),
  public.complete_onboarding(jsonb),
  public.delete_own_account()
from public, anon;
grant execute on function
  public.save_transaction(uuid, jsonb),
  public.import_transactions(jsonb),
  public.apply_recurring(uuid, date, date[], date),
  public.copy_budgets(date, date),
  public.complete_onboarding(jsonb),
  public.delete_own_account()
to authenticated;
