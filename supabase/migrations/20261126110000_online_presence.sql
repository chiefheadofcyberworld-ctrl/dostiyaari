-- ============================================================================
-- Dostiyaari — Online Presence / Last Seen (Phase 6B)
-- New migration only.
-- ============================================================================

create table if not exists public.user_last_seen (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.user_last_seen is
  'Last-seen timestamps for offline users. Updated by the owning client.';

alter table public.user_last_seen enable row level security;

-- A user can read their own last-seen and that of friends or conversation partners.
create policy user_last_seen_select on public.user_last_seen
  for select using (
    user_id = auth.uid()
    or exists (
      select 1 from public.friendships f
      where (f.user_id = least(auth.uid(), user_id) and f.friend_id = greatest(auth.uid(), user_id))
    )
    or exists (
      select 1 from public.conversation_members a
      join public.conversation_members b on b.conversation_id = a.conversation_id
      where a.user_id = auth.uid() and b.user_id = user_last_seen.user_id
    )
  );

create policy user_last_seen_insert on public.user_last_seen
  for insert with check (user_id = auth.uid());

create policy user_last_seen_update on public.user_last_seen
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Privileges
revoke all on public.user_last_seen from public;
revoke all on public.user_last_seen from anon;
revoke all on public.user_last_seen from authenticated;

grant usage on schema public to authenticated;
grant select on public.user_last_seen to authenticated;
grant insert on public.user_last_seen to authenticated;
grant update on public.user_last_seen to authenticated;
