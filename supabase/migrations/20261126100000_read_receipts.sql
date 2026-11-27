-- ============================================================================
-- Dostiyaari — Read Receipts & Unread Counts (Phase 6A)
-- New migration only; previous migration is untouched.
-- ============================================================================

-- 1. Track when a message has been read by its recipient.
alter table public.messages
  add column if not exists read_at timestamptz;

comment on column public.messages.read_at is
  'Timestamp when the recipient read the message. NULL = unread. Maintained only by recipient updates; never reused as edited_at.';

create index if not exists idx_messages_read_at
  on public.messages (conversation_id, sender_id, read_at)
  where deleted_at is null;

-- 2. Preserve an existing read_at (never overwrite once set).
create or replace function public.preserve_message_read_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.read_at is not null then
    new.read_at = old.read_at;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_messages_preserve_read_at on public.messages;
create trigger trg_messages_preserve_read_at
  before update on public.messages
  for each row execute function public.preserve_message_read_at();

-- 3. RLS: recipient may mark messages addressed to them as read.
--    sender-only content editing remains governed by messages_update.
create policy messages_update_read on public.messages
  for update
  using (
    public.am_i_conversation_member(conversation_id)
    and sender_id <> auth.uid()
    and not public.i_have_block_with_member(conversation_id)
  )
  with check (
    public.am_i_conversation_member(conversation_id)
    and sender_id <> auth.uid()
    and not public.i_have_block_with_member(conversation_id)
  );

-- 4. Privilege hygiene for the new column.
revoke all (read_at) on public.messages from authenticated;
grant select (read_at) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
