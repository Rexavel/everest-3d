-- Weather for Everest 3D. Visitors can read; only the scheduled job can write.

create table public.forecast_runs (
  id uuid primary key default gen_random_uuid(),
  issued_at timestamptz not null,
  -- Set last, so visitors never see a half-written forecast.
  complete boolean not null default false
);
create index forecast_runs_newest on public.forecast_runs (issued_at desc) where complete;

create table public.forecasts (
  run_id uuid not null references public.forecast_runs (id) on delete cascade,
  checkpoint_id text not null,
  valid_time timestamptz not null,
  temperature_c real not null,
  temperature_low_c real not null,
  temperature_high_c real not null,
  wind_ms real not null check (wind_ms >= 0),
  wind_low_ms real not null check (wind_low_ms >= 0),
  wind_high_ms real not null check (wind_high_ms >= 0),
  wind_direction_deg real not null check (wind_direction_deg between 0 and 360),
  snowfall_cm real not null check (snowfall_cm >= 0),
  cloud_percent real not null check (cloud_percent between 0 and 100),
  primary key (run_id, checkpoint_id, valid_time)
);

-- What each source predicted, kept to be scored later.
create table public.forecast_archive (
  checkpoint_id text not null,
  source text not null check (source in ('professional', 'persistence', 'ml')),
  issued_at timestamptz not null,
  valid_time timestamptz not null,
  temperature_c real not null,
  wind_ms real not null check (wind_ms >= 0),
  primary key (checkpoint_id, source, issued_at, valid_time)
);

-- The best estimate of what actually happened.
create table public.analyses (
  checkpoint_id text not null,
  valid_time timestamptz not null,
  temperature_c real not null,
  wind_ms real not null check (wind_ms >= 0),
  primary key (checkpoint_id, valid_time)
);

-- Past forecasts can't be changed, so the scoreboard stays honest.
create function public.reject_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Archived forecasts cannot be changed';
end;
$$;
revoke execute on function public.reject_change() from public, anon, authenticated;

create trigger forecast_archive_is_permanent
before update on public.forecast_archive
for each row execute function public.reject_change();

alter table public.forecast_runs enable row level security;
alter table public.forecasts enable row level security;
alter table public.forecast_archive enable row level security;
alter table public.analyses enable row level security;

revoke all on public.forecast_runs, public.forecasts, public.forecast_archive, public.analyses
  from anon, authenticated;
grant select on public.forecast_runs, public.forecasts, public.forecast_archive, public.analyses
  to anon;
grant select, insert, update, delete
  on public.forecast_runs, public.forecasts, public.forecast_archive, public.analyses
  to service_role;

create policy "Visitors read finished runs" on public.forecast_runs
  for select to anon using (complete);
create policy "Visitors read forecasts from finished runs" on public.forecasts
  for select to anon using (
    exists (select 1 from public.forecast_runs r where r.id = run_id and r.complete)
  );
create policy "Visitors read past forecasts" on public.forecast_archive
  for select to anon using (true);
create policy "Visitors read analyses" on public.analyses
  for select to anon using (true);
