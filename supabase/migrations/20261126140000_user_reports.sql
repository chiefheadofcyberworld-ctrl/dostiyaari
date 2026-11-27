-- ============================================================================
-- Dostiyaari — User Reports (Phase 9)
-- New migration only.
-- ============================================================================

create table if not exists public.user_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reported_id uuid not null references auth.users (id) on delete cascade,
  reason      text not null check (reason in ('spam','harassment','impersonation','inappropriate','other')),
  details     text,
  created_at  timestamptz not null default now(),
  constraint user_reports_no_self check (reporter_id <> reported_id)
);

create unique index if not exists uq_user_reports_reporter_reported
  on public.user_reports (reporter_id, reported_id);

alter table public.user_reports enable row level security;

create policy user_reports_select on public.user_reports
  for select using (reporter_id = auth.uid());

create policy user_reports_insert on public.user_reports
  for insert with check (reporter_id = auth.uid() and reported_id <> auth.uid());

revoke all on public.user_reports from public;
revoke all on public.user_reports from anon;
revoke all on public.user_reports from authenticated;

grant usage on schema public to authenticated;
grant select on public.user_reports to authenticated;
grant insert on public.user_reports to authenticated;
