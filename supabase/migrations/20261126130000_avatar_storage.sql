-- ============================================================================
-- Dostiyaari — Profile Avatar Storage (Phase 8)
-- New migration only.
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

-- Authenticated users can read all avatar objects (public bucket).
create policy avatars_select on storage.objects
  for select
  using (bucket_id = 'avatars');

-- Users can upload only into their own folder.
create policy avatars_insert on storage.objects
  for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can update only their own files.
create policy avatars_update on storage.objects
  for update
  using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete only their own files.
create policy avatars_delete on storage.objects
  for delete
  using (
    bucket_id = 'avatars'
    and auth.uid() is not null
    and (storage.foldername(name))[1] = auth.uid()::text
  );
