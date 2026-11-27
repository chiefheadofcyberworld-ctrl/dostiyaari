-- ============================================================================
-- Dostiyaari — Secure Online Status (Phase 10.1)
-- New migration only.
-- ============================================================================

create table if not exists public.user_online_status (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_heartbeat timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_user_online_status_heartbeat
  on public.user_online_status (last_heartbeat);

alter table public.user_online_status enable row level security;

create policy user_online_status_select on public.user_online_status
  for select using (
    user_id = auth.uid()
    or (
      not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = auth.uid() and b.blocked_id = user_online_status.user_id)
           or (b.blocker_id = user_online_status.user_id and b.blocked_id = auth.uid())
      )
      and coalesce((select online_visibility from public.user_privacy_settings where user_id = user_online_status.user_id), 'everyone') = 'everyone'
    )
    or (
      not exists (
        select 1 from public.user_blocks b
        where (b.blocker_id = auth.uid() and b.blocked_id = user_online_status.user_id)
           or (b.blocker_id = user_online_status.user_id and b.blocked_id = auth.uid())
      )
      and coalesce((select online_visibility from public.user_privacy_settings where user_id = user_online_status.user_id), 'everyone') = 'friends'
      and exists (
        select 1 from public.friendships f
        where f.user_id = least(auth.uid(), user_online_status.user_id)
          and f.friend_id = greatest(auth.uid(), user_online_status.user_id)
      )
    )
  );

create policy user_online_status_insert on public.user_online_status
  for insert with check (user_id = auth.uid());

create policy user_online_status_update on public.user_online_status
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.user_online_status from public;
revoke all on public.user_online_status from anon;
revoke all on public.user_online_status from authenticated;

grant usage on schema public to authenticated;
grant select on public.user_online_status to authenticated;
grant insert on public.user_online_status to authenticated;
grant update on public.user_online_status to authenticated;
