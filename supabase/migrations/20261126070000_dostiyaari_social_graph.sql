-- ============================================================================
-- Dostiyaari — Social Graph & Messaging Foundation
-- Migration: friend requests, friendships, conversations, conversation
--            members, messages and user blocks, with Row Level Security.
--
-- Security model (see report for full rationale):
--   * Writes that must be authorized/atomic go through SECURITY DEFINER RPCs:
--       - accept_friend_request(request_id)      -> status + friendship, atomic
--       - reject_friend_request(request_id)      -> status, atomic
--       - create_direct_conversation(other_user) -> members, atomic, friends-only
--     Clients have NO direct INSERT/UPDATE path for friendships, conversations,
--     conversation_members, or friend_requests.status.
--
-- Assumptions (derived from existing app code, NOT invented):
--   * Identity lives in auth.users(id); profiles.id == auth.users.id.
--   * This migration does NOT create/alter/reference the `profiles` table.
--   * gen_random_uuid() is available (PostgreSQL 13+ / Supabase default).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. friend_requests
-- ----------------------------------------------------------------------------
create table if not exists public.friend_requests (
  id          uuid primary key default gen_random_uuid(),
  sender_id   uuid not null references auth.users (id) on delete cascade,
  receiver_id uuid not null references auth.users (id) on delete cascade,
  status      text not null default 'pending'
                check (status in ('pending', 'accepted', 'rejected')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint friend_requests_no_self check (sender_id <> receiver_id)
);

comment on table public.friend_requests is
  'Connection requests. Status changes happen only via accept/reject RPCs.';

-- At most one outstanding (pending) request per ordered pair.
create unique index if not exists uq_friend_requests_pending
  on public.friend_requests (sender_id, receiver_id)
  where status = 'pending';

-- At most one outstanding request per unordered pair (no reciprocal pending).
create unique index if not exists uq_friend_requests_pending_pair
  on public.friend_requests (least(sender_id, receiver_id), greatest(sender_id, receiver_id))
  where status = 'pending';

create index if not exists idx_friend_requests_receiver
  on public.friend_requests (receiver_id, status);
create index if not exists idx_friend_requests_sender
  on public.friend_requests (sender_id, status);

-- ----------------------------------------------------------------------------
-- 2. friendships (canonical order user_id < friend_id)
-- ----------------------------------------------------------------------------
create table if not exists public.friendships (
  user_id    uuid not null references auth.users (id) on delete cascade,
  friend_id  uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint friendships_canonical_order check (user_id < friend_id)
);

comment on table public.friendships is
  'Undirected friendships, canonical order. Rows are created only by accept_friend_request().';

create index if not exists idx_friendships_friend
  on public.friendships (friend_id);

-- ----------------------------------------------------------------------------
-- 3. conversations
-- ----------------------------------------------------------------------------
create table if not exists public.conversations (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.conversations is
  'One-to-one conversation container. Created only via create_direct_conversation().';

-- ----------------------------------------------------------------------------
-- 4. conversation_members
-- ----------------------------------------------------------------------------
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  joined_at       timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

comment on table public.conversation_members is
  'Conversation members. Populated only by create_direct_conversation().';

create index if not exists idx_conversation_members_user
  on public.conversation_members (user_id);

-- ----------------------------------------------------------------------------
-- 5. messages
-- ----------------------------------------------------------------------------
create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id       uuid not null references auth.users (id) on delete cascade,
  content         text not null check (char_length(content) between 1 and 4000),
  created_at      timestamptz not null default now(),
  edited_at       timestamptz,
  deleted_at      timestamptz
);

comment on table public.messages is
  'Messages. deleted_at supports future soft deletion.';

create index if not exists idx_messages_conversation_created
  on public.messages (conversation_id, created_at);
create index if not exists idx_messages_sender
  on public.messages (sender_id);

-- ----------------------------------------------------------------------------
-- 6. user_blocks
-- ----------------------------------------------------------------------------
create table if not exists public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_no_self check (blocker_id <> blocked_id)
);

comment on table public.user_blocks is
  'Directional blocks. A block in either direction prevents new interactions.';

create index if not exists idx_user_blocks_blocked
  on public.user_blocks (blocked_id);

-- ============================================================================
-- Caller-scoped helper functions — SECURITY DEFINER, fixed empty search_path,
-- fully qualified names. Each derives the caller from auth.uid() internally, so
-- clients CANNOT probe arbitrary users' relationships/blocks/membership by
-- passing arbitrary UUIDs (only self-relative questions are answerable). They
-- return booleans and back RLS policies / RPCs; they are not a write path.
-- ============================================================================

-- Remove the previous arbitrary-UUID helpers to eliminate the probing surface.
drop function if exists public.has_block_between(uuid, uuid);
drop function if exists public.is_conversation_member(uuid, uuid);
drop function if exists public.are_friends(uuid, uuid);
drop function if exists public.has_block_with_member(uuid, uuid);

-- Is there a block (either direction) between the caller and `other`?
create or replace function public.blocks_exist_between_me_and(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = auth.uid() and blocked_id = other)
       or (blocker_id = other and blocked_id = auth.uid())
  );
$$;

-- Is the caller a member of `conv`?
create or replace function public.am_i_conversation_member(conv uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = conv and user_id = auth.uid()
  );
$$;

-- Is the caller friends with `other`?
create or replace function public.am_i_friends_with(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships
    where user_id = least(auth.uid(), other)
      and friend_id = greatest(auth.uid(), other)
  );
$$;

-- Does the caller have a block (either direction) with any OTHER member of conv?
-- A non-member gets `false` and cannot probe the block relationships of a
-- conversation they are not part of.
create or replace function public.i_have_block_with_member(conv uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not exists (
      select 1 from public.conversation_members
      where conversation_id = conv and user_id = auth.uid()
    ) then false
    else exists (
      select 1 from public.conversation_members m
      where m.conversation_id = conv
        and m.user_id <> auth.uid()
        and public.blocks_exist_between_me_and(m.user_id)
    )
  end;
$$;

revoke execute on function public.blocks_exist_between_me_and(uuid) from public;
revoke execute on function public.am_i_conversation_member(uuid) from public;
revoke execute on function public.am_i_friends_with(uuid) from public;
revoke execute on function public.i_have_block_with_member(uuid) from public;
grant execute on function public.blocks_exist_between_me_and(uuid) to authenticated;
grant execute on function public.am_i_conversation_member(uuid) to authenticated;
grant execute on function public.am_i_friends_with(uuid) to authenticated;
grant execute on function public.i_have_block_with_member(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- Pair-level transaction lock. Serializes operations that must observe a
-- consistent block/friend state for the SAME unordered user pair (block
-- creation, request acceptance, conversation creation, message send). The key
-- is canonical (order-independent) so both directions map to one lock; only
-- one key is ever taken per transaction, so there is no lock-ordering deadlock.
-- Called only from SECURITY DEFINER functions/triggers (runs as owner).
-- ----------------------------------------------------------------------------
create or replace function public.pair_advisory_lock(a uuid, b uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(
    hashtextextended(least(a, b)::text || '|' || greatest(a, b)::text, 0)
  );
$$;

revoke execute on function public.pair_advisory_lock(uuid, uuid) from public;

-- ============================================================================
-- Write RPCs (SECURITY DEFINER). The caller is always auth.uid(); ownership is
-- the migration role, so these bypass RLS by design and perform their own
-- authorization. All multi-step work is a single transaction (one function).
-- ============================================================================

-- Accept a pending request: set status + create canonical friendship atomically.
create or replace function public.accept_friend_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sender   uuid;
  v_receiver uuid;
  v_status   text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  -- Read the pair (no lock) to compute the canonical lock key.
  select sender_id, receiver_id
    into v_sender, v_receiver
    from public.friend_requests
   where id = p_request_id;

  if not found then
    raise exception 'request not found';
  end if;

  -- Serialize with concurrent block creation / request insert / messaging for
  -- this pair BEFORE taking the row lock (consistent lock ordering).
  perform public.pair_advisory_lock(v_sender, v_receiver);

  -- Re-read under the pair lock for a consistent READ COMMITTED snapshot.
  select sender_id, receiver_id, status
    into v_sender, v_receiver, v_status
    from public.friend_requests
   where id = p_request_id
   for update;

  if not found then
    raise exception 'request not found';
  end if;

  if v_receiver is distinct from auth.uid() then
    raise exception 'only the receiver may accept';
  end if;

  if v_status is distinct from 'pending' then
    raise exception 'request is not pending';
  end if;

  if public.blocks_exist_between_me_and(v_sender) then
    raise exception 'cannot accept: a block exists';
  end if;

  update public.friend_requests
     set status = 'accepted'
   where id = p_request_id;

  insert into public.friendships (user_id, friend_id)
  values (least(v_sender, v_receiver), greatest(v_sender, v_receiver))
  on conflict (user_id, friend_id) do nothing;
end;
$$;

-- Reject a pending request.
create or replace function public.reject_friend_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_receiver uuid;
  v_status   text;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select receiver_id, status
    into v_receiver, v_status
    from public.friend_requests
   where id = p_request_id
   for update;

  if not found then
    raise exception 'request not found';
  end if;

  if v_receiver is distinct from auth.uid() then
    raise exception 'only the receiver may reject';
  end if;

  if v_status is distinct from 'pending' then
    raise exception 'request is not pending';
  end if;

  update public.friend_requests
     set status = 'rejected'
   where id = p_request_id;
end;
$$;

-- Create (or reuse) a one-to-one conversation with a friend. Members only.
create or replace function public.create_direct_conversation(p_other_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me   uuid := auth.uid();
  v_conv uuid;
begin
  if v_me is null then
    raise exception 'not authenticated';
  end if;

  if p_other_user is null or p_other_user = v_me then
    raise exception 'invalid participant';
  end if;

  -- Acquire the pair lock BEFORE reading friendship/block state, so a concurrent
  -- block/unfriend/accept cannot change the answer between check and use.
  perform public.pair_advisory_lock(v_me, p_other_user);

  -- Re-check friendship and blocks AFTER acquiring the lock (READ COMMITTED).
  if not public.am_i_friends_with(p_other_user) then
    raise exception 'you can only chat with friends';
  end if;

  if public.blocks_exist_between_me_and(p_other_user) then
    raise exception 'cannot start a conversation: a block exists';
  end if;

  -- Reuse an existing conversation containing exactly these two members.
  select m.conversation_id
    into v_conv
    from public.conversation_members m
    join public.conversation_members m2
      on m2.conversation_id = m.conversation_id
     and m2.user_id = p_other_user
   where m.user_id = v_me
   limit 1;

  if v_conv is not null then
    return v_conv;
  end if;

  insert into public.conversations default values
    returning id into v_conv;

  insert into public.conversation_members (conversation_id, user_id)
  values (v_conv, v_me), (v_conv, p_other_user);

  return v_conv;
end;
$$;

revoke execute on function public.accept_friend_request(uuid) from public;
revoke execute on function public.reject_friend_request(uuid) from public;
revoke execute on function public.create_direct_conversation(uuid) from public;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.reject_friend_request(uuid) to authenticated;
grant execute on function public.create_direct_conversation(uuid) to authenticated;

-- ============================================================================
-- Triggers
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_friend_requests_updated_at
  before update on public.friend_requests
  for each row execute function public.set_updated_at();

create trigger trg_conversations_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

-- Enforce at most 2 members. Locks the conversation row so concurrent member
-- inserts cannot both observe count < 2 (race-condition safe).
create or replace function public.enforce_one_to_one_members()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.conversations
   where id = new.conversation_id
   for update;

  if (
    select count(*) from public.conversation_members
    where conversation_id = new.conversation_id
  ) >= 2 then
    raise exception 'one-to-one conversations allow at most 2 members';
  end if;
  return new;
end;
$$;

create trigger trg_enforce_one_to_one_members
  before insert on public.conversation_members
  for each row execute function public.enforce_one_to_one_members();

create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

create trigger trg_touch_conversation_on_message
  after insert on public.messages
  for each row execute function public.touch_conversation_on_message();

-- Maintain edited_at automatically when (and only when) content changes.
-- Clients cannot set edited_at directly (no column UPDATE privilege); this
-- server-side trigger is the sole writer of edited_at.
create or replace function public.set_message_edited_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.content is distinct from old.content then
    new.edited_at = now();
  end if;
  return new;
end;
$$;

create trigger trg_messages_edited_at
  before update on public.messages
  for each row execute function public.set_message_edited_at();

-- Take the pair lock when a block is created, so a concurrent accept/message/
-- conversation for the same pair is serialized against this block. Authorization
-- is validated BEFORE any lock is taken.
create or replace function public.lock_block_pair()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.blocker_id is distinct from auth.uid() then
    raise exception 'not authorized to create this block';
  end if;

  perform public.pair_advisory_lock(new.blocker_id, new.blocked_id);
  return new;
end;
$$;

create trigger trg_user_blocks_pair_lock
  before insert on public.user_blocks
  for each row execute function public.lock_block_pair();

-- Take the pair lock(s) when sending a message, serializing against concurrent
-- block creation for the sender/other-member pair (one other member in 1:1).
-- Authorization (sender identity + conversation membership) is validated BEFORE
-- any lock is taken.
create or replace function public.lock_message_pair()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m record;
begin
  if new.sender_id is distinct from auth.uid() then
    raise exception 'not authorized to send as this user';
  end if;

  if not exists (
    select 1 from public.conversation_members
     where conversation_id = new.conversation_id
       and user_id = auth.uid()
  ) then
    raise exception 'not a member of this conversation';
  end if;

  for m in
    select user_id from public.conversation_members
     where conversation_id = new.conversation_id
       and user_id <> new.sender_id
  loop
    perform public.pair_advisory_lock(new.sender_id, m.user_id);

    -- Explicit block check AFTER the lock (do not rely only on the RLS policy),
    -- so a block committed concurrently is observed here under READ COMMITTED.
    if exists (
      select 1 from public.user_blocks
       where (blocker_id = new.sender_id and blocked_id = m.user_id)
          or (blocker_id = m.user_id and blocked_id = new.sender_id)
    ) then
      raise exception 'cannot send message: a block exists';
    end if;
  end loop;
  return new;
end;
$$;

create trigger trg_messages_pair_lock
  before insert on public.messages
  for each row execute function public.lock_message_pair();

-- Serialize friend_requests INSERT against block creation / acceptance using the
-- same canonical pair lock, and re-validate block/friendship state AFTER the
-- lock (READ COMMITTED). Authorization is checked BEFORE the lock.
create or replace function public.lock_friend_request_pair()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.sender_id is distinct from auth.uid() then
    raise exception 'not authorized to send this request';
  end if;

  if new.receiver_id = new.sender_id then
    raise exception 'cannot send a request to yourself';
  end if;

  perform public.pair_advisory_lock(new.sender_id, new.receiver_id);

  if public.am_i_friends_with(new.receiver_id) then
    raise exception 'you are already friends';
  end if;

  if public.blocks_exist_between_me_and(new.receiver_id) then
    raise exception 'cannot send request: a block exists';
  end if;

  return new;
end;
$$;

create trigger trg_friend_requests_pair_lock
  before insert on public.friend_requests
  for each row execute function public.lock_friend_request_pair();

-- Serialize direct friendship deletion against create_direct_conversation using
-- the same canonical pair lock, so conversation creation rechecks friendship
-- against a stable state.
create or replace function public.lock_friendship_delete_pair()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Authorize BEFORE taking any lock.
  if auth.uid() is distinct from old.user_id
     and auth.uid() is distinct from old.friend_id then
    raise exception 'not authorized to remove this friendship';
  end if;

  perform public.pair_advisory_lock(old.user_id, old.friend_id);
  return old;
end;
$$;

create trigger trg_friendships_pair_lock
  before delete on public.friendships
  for each row execute function public.lock_friendship_delete_pair();

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table public.friend_requests      enable row level security;
alter table public.friendships          enable row level security;
alter table public.conversations        enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages             enable row level security;
alter table public.user_blocks          enable row level security;

-- ---- friend_requests -------------------------------------------------------
create policy friend_requests_select on public.friend_requests
  for select using (sender_id = auth.uid() or receiver_id = auth.uid());

create policy friend_requests_insert on public.friend_requests
  for insert with check (
    sender_id = auth.uid()
    and receiver_id <> auth.uid()
    and status = 'pending'
    and not public.am_i_friends_with(receiver_id)
    and not public.blocks_exist_between_me_and(receiver_id)
  );

-- No UPDATE policy: status changes only via accept/reject RPCs.
-- Only the sender may cancel (delete) their OWN, still-pending request.
-- Accepted/rejected records are retained and cannot be deleted via this policy.
create policy friend_requests_delete on public.friend_requests
  for delete using (sender_id = auth.uid() and status = 'pending');

-- ---- friendships -----------------------------------------------------------
create policy friendships_select on public.friendships
  for select using (user_id = auth.uid() or friend_id = auth.uid());

-- No INSERT policy: friendships are created only by accept_friend_request().
create policy friendships_delete on public.friendships
  for delete using (user_id = auth.uid() or friend_id = auth.uid());

-- ---- conversations ---------------------------------------------------------
-- No INSERT policy: conversations are created only via create_direct_conversation().
create policy conversations_select on public.conversations
  for select using (public.am_i_conversation_member(id));

-- ---- conversation_members --------------------------------------------------
create policy conversation_members_select on public.conversation_members
  for select using (public.am_i_conversation_member(conversation_id));

-- No INSERT policy: membership is set only by create_direct_conversation().
-- A member may remove themselves (leave).
create policy conversation_members_delete on public.conversation_members
  for delete using (user_id = auth.uid());

-- ---- messages --------------------------------------------------------------
create policy messages_select on public.messages
  for select using (public.am_i_conversation_member(conversation_id));

create policy messages_insert on public.messages
  for insert with check (
    sender_id = auth.uid()
    and public.am_i_conversation_member(conversation_id)
    and not public.i_have_block_with_member(conversation_id)
  );

-- Author may edit content only; cannot re-target the message to a conversation
-- they are not a member of, nor change the sender (also enforced by the
-- column-level UPDATE grant below).
create policy messages_update on public.messages
  for update using (sender_id = auth.uid())
  with check (
    sender_id = auth.uid()
    and public.am_i_conversation_member(conversation_id)
    and not public.i_have_block_with_member(conversation_id)
  );

create policy messages_delete on public.messages
  for delete using (sender_id = auth.uid());

-- ---- user_blocks -----------------------------------------------------------
create policy user_blocks_select on public.user_blocks
  for select using (blocker_id = auth.uid());

create policy user_blocks_insert on public.user_blocks
  for insert with check (blocker_id = auth.uid() and blocked_id <> auth.uid());

create policy user_blocks_delete on public.user_blocks
  for delete using (blocker_id = auth.uid());

-- ============================================================================
-- Privileges (least privilege; overrides Supabase default privileges).
-- PUBLIC is revoked FIRST: every role is implicitly a member of PUBLIC, so any
-- PUBLIC grant would silently re-allow anon/authenticated. anon and authenticated
-- are then fully cleared (table-level AND column-level) before the intended
-- least-privilege grants are (re)applied. authenticated never receives
-- table-level INSERT/UPDATE, so the column-level restrictions on messages and
-- friend_requests cannot be overridden.
-- ============================================================================

revoke all on
  public.friend_requests,
  public.friendships,
  public.conversations,
  public.conversation_members,
  public.messages,
  public.user_blocks
from public;

revoke all on
  public.friend_requests,
  public.friendships,
  public.conversations,
  public.conversation_members,
  public.messages,
  public.user_blocks
from anon;

-- Clear any pre-existing table-level privileges on authenticated.
revoke all on
  public.friend_requests,
  public.friendships,
  public.conversations,
  public.conversation_members,
  public.messages,
  public.user_blocks
from authenticated;

-- Audit/clear any pre-existing column-level privileges on authenticated.
revoke all (id, sender_id, receiver_id, status, created_at, updated_at)
  on public.friend_requests from authenticated;
revoke all (id, conversation_id, sender_id, content, created_at, edited_at, deleted_at)
  on public.messages from authenticated;
revoke all (blocker_id, blocked_id, created_at)
  on public.user_blocks from authenticated;

grant usage on schema public to authenticated;

-- Table-level: read + delete only (rows are governed by RLS).
grant select on
  public.friend_requests,
  public.friendships,
  public.conversations,
  public.conversation_members,
  public.messages,
  public.user_blocks
to authenticated;

grant delete on
  public.friend_requests,
  public.friendships,
  public.conversation_members,
  public.messages,
  public.user_blocks
to authenticated;

-- Column-level INSERT: clients may supply only the user-controlled columns.
-- id/timestamps/status are generated or DB-controlled.
grant insert (sender_id, receiver_id) on public.friend_requests to authenticated;
grant insert (conversation_id, sender_id, content) on public.messages to authenticated;
grant insert (blocker_id, blocked_id) on public.user_blocks to authenticated;

-- Column-level UPDATE: a client may edit ONLY message content.
-- id, conversation_id, sender_id, created_at, edited_at, deleted_at are NOT
-- updatable by clients; edited_at is maintained by a trigger.
grant update (content) on public.messages to authenticated;

-- NOTE: authenticated is intentionally NEVER granted table-level INSERT/UPDATE
-- (only the column-level grants above), so the column restrictions cannot be
-- overridden. Do NOT add a blanket `revoke insert/update` here — on PostgreSQL
-- that also drops the column-level ACL entries just granted.

-- ============================================================================
-- End of migration
-- ============================================================================