-- ============================================================================
-- Dostiyaari — Privacy Settings (Phase 10)
-- New migration only.
-- ============================================================================

create table if not exists public.user_privacy_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_seen_visibility text not null default 'everyone' check (last_seen_visibility in ('everyone','friends','nobody')),
  online_visibility text not null default 'everyone' check (online_visibility in ('everyone','friends','nobody')),
  read_receipts boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_privacy_settings enable row level security;

create policy user_privacy_settings_select on public.user_privacy_settings
  for select using (user_id = auth.uid());

create policy user_privacy_settings_insert on public.user_privacy_settings
  for insert with check (user_id = auth.uid());

create policy user_privacy_settings_update on public.user_privacy_settings
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.user_privacy_settings from public;
revoke all on public.user_privacy_settings from anon;
revoke all on public.user_privacy_settings from authenticated;

grant usage on schema public to authenticated;
grant select on public.user_privacy_settings to authenticated;
grant insert on public.user_privacy_settings to authenticated;
grant update on public.user_privacy_settings to authenticated;

-- Enforce last_seen visibility preference.
drop policy if exists user_last_seen_select on public.user_last_seen;
create policy user_last_seen_select on public.user_last_seen
  for select using (
    user_id = auth.uid()
    or (
      coalesce((select last_seen_visibility from public.user_privacy_settings where user_id = user_last_seen.user_id), 'everyone') = 'everyone'
      and (
        exists (select 1 from public.friendships f where f.user_id = least(auth.uid(), user_last_seen.user_id) and f.friend_id = greatest(auth.uid(), user_last_seen.user_id))
        or exists (select 1 from public.conversation_members a join public.conversation_members b on b.conversation_id=a.conversation_id where a.user_id=auth.uid() and b.user_id=user_last_seen.user_id)
      )
    )
    or (
      coalesce((select last_seen_visibility from public.user_privacy_settings where user_id = user_last_seen.user_id), 'everyone') = 'friends'
      and exists (select 1 from public.friendships f where f.user_id = least(auth.uid(), user_last_seen.user_id) and f.friend_id = greatest(auth.uid(), user_last_seen.user_id))
    )
  );
drop policy if exists messages_update_read on public.messages;
create policy messages_update_read on public.messages
  for update
  using (
    public.am_i_conversation_member(conversation_id)
    and sender_id <> auth.uid()
    and not public.i_have_block_with_member(conversation_id)
    and coalesce((select read_receipts from public.user_privacy_settings where user_id = auth.uid()), true)
  )
  with check (
    public.am_i_conversation_member(conversation_id)
    and sender_id <> auth.uid()
    and not public.i_have_block_with_member(conversation_id)
  );
