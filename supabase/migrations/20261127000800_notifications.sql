-- In-app notifications. The notices themselves are calculated from existing records;
-- only which ones have been read, and which groups are switched off, is stored.
-- No existing rows are changed. Safe to run more than once.

alter table public.user_preferences
  add column if not exists muted_notifications text[] not null default '{}'
    check (muted_notifications <@ array['payments','budgets','goals','cashFlow']);

create table if not exists public.notification_reads (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Identifies one event, for example "budget:<budget id>:exceeded".
  key text not null check (char_length(key) between 3 and 160),
  read_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.notification_reads enable row level security;

drop policy if exists "Owner has access" on public.notification_reads;
create policy "Owner has access" on public.notification_reads for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Marking as unread removes the row, so nothing ever needs updating.
revoke all on public.notification_reads from anon, authenticated;
grant select, insert, delete on public.notification_reads to authenticated;
