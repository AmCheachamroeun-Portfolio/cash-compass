-- Target of the daily check in .github/workflows/supabase-keep-alive.yml.
-- One static row with no personal or financial data. Anonymous requests may read
-- it; the anonymous and signed-in roles cannot add, change or remove it.
-- Safe to run more than once.

create table if not exists public.health_check (
  id smallint primary key default 1 check (id = 1)
);

insert into public.health_check (id) values (1) on conflict (id) do nothing;

-- With row level security on and no insert, update or delete policy, writes are denied.
alter table public.health_check enable row level security;

drop policy if exists "Anonymous can read the health check" on public.health_check;
create policy "Anonymous can read the health check" on public.health_check
  for select to anon
  using (id = 1);

-- Table privileges are the second barrier: remove Supabase's defaults, then allow
-- only reading, and only for anonymous requests.
revoke all on public.health_check from public, anon, authenticated;
grant select on public.health_check to anon;
