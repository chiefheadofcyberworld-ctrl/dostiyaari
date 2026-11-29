-- Add read_at to messages and RLS policy for updating read_at
alter table public.messages
  add column if not exists read_at timestamptz;

create policy messages_update_read_at on public.messages
  for update using (
    public.am_i_conversation_member(conversation_id)
    and sender_id <> auth.uid()
  )
  with check (
    public.am_i_conversation_member(conversation_id)
    and sender_id <> auth.uid()
  );
