-- Date-based exchange rates, so that changing today's rate leaves earlier results alone.
--
-- A rate applies from its effective_date until a later one for the same pair starts.
-- A rate without a date is the "opening" rate: it covers any date that no dated rate does.
--
-- Rates saved before this migration keep no date and so become opening rates. Past
-- results are unchanged. No historical rates are invented: until dated rates are added,
-- history is converted with the single rate that was recorded.
-- Safe to run more than once.

alter table public.exchange_rates
  add column if not exists effective_date date
    check (effective_date between '1970-01-01' and '2100-12-31');

-- One rate per pair and start date, whichever direction it was entered in.
-- "nulls not distinct" also limits each pair to a single opening rate.
create unique index if not exists exchange_rates_pair_date_key
  on public.exchange_rates (user_id, least(base, quote), greatest(base, quote), effective_date)
  nulls not distinct;

-- Replaced by the index above. No rows are changed or removed.
drop index if exists public.exchange_rates_pair_key;
