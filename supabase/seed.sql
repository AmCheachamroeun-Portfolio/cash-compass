-- OPTIONAL development data. Never run this against a project with real records.
--
-- 1. Register a throwaway user in your development project.
-- 2. Paste that email below, then run this file in the SQL editor.

do $$
declare
  v_email text := 'dev@example.com';  -- change me
  v_user uuid;
  v_bank uuid;
  v_savings uuid;
  v_transfer uuid;
  v_month date;
begin
  select id into v_user from auth.users where email = v_email;
  if v_user is null then
    raise notice 'No user with email %, nothing seeded.', v_email;
    return;
  end if;
  if exists (select 1 from public.accounts where user_id = v_user) then
    raise notice 'This user already has accounts, nothing seeded.';
    return;
  end if;

  update public.profiles set display_name = 'Dev User', onboarded_at = now() where id = v_user;

  insert into public.accounts (user_id, name, type, currency, initial_balance, icon, color)
    values (v_user, 'Everyday Account', 'bank', 'USD', 1500, 'landmark', 'pine')
    returning id into v_bank;
  insert into public.accounts (user_id, name, type, currency, initial_balance, icon, color)
    values (v_user, 'Savings', 'savings', 'USD', 3000, 'piggy-bank', 'sea')
    returning id into v_savings;

  for i in 0..5 loop
    v_month := (date_trunc('month', current_date) - make_interval(months => i))::date;

    insert into public.transactions (user_id, type, account_id, category_id, amount, date, description)
    select v_user, x.kind, v_bank, c.id, x.amount, v_month + x.day, x.description
    from (values
      ('income', 'Salary', 2600, 0, 'Monthly salary'),
      ('expense', 'Housing', 750, 1, 'Rent'),
      ('expense', 'Food and dining', 86.40, 4, 'Groceries'),
      ('expense', 'Transportation', 24.50, 6, 'Fuel'),
      ('expense', 'Utilities', 52.10, 8, 'Electricity')
    ) as x(kind, category, amount, day, description)
    join public.categories c on c.user_id = v_user and c.kind = x.kind and c.name = x.category
    where v_month + x.day <= current_date;

    if v_month + 2 <= current_date then
      insert into public.transactions (user_id, type, account_id, amount, date, description)
        values (v_user, 'transfer', v_bank, 400, v_month + 2, 'Monthly saving')
        returning id into v_transfer;
      insert into public.transfers (transaction_id, user_id, destination_account_id, destination_amount)
        values (v_transfer, v_user, v_savings, 400);
    end if;
  end loop;

  insert into public.budgets (user_id, month, amount, currency)
    values (v_user, date_trunc('month', current_date)::date, 1500, 'USD');
  insert into public.savings_goals (user_id, name, target_amount, initial_amount, currency, icon, color)
    values (v_user, 'Emergency fund', 6000, 1200, 'USD', 'shield', 'pine');
end $$;
