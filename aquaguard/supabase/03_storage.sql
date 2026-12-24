-- AQUAGUARD 03: PRIVATE IMAGE STORAGE
-- Run after 02_security.sql. Files are saved as  <user-id>/<random>.jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-images', 'report-images', false, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "aquaguard upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'report-images'
    and (storage.foldername(name))[1] = auth.uid()::text and public.is_active_user());

create policy "aquaguard read own or admin" on storage.objects for select to authenticated
  using (bucket_id = 'report-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create policy "aquaguard delete own or admin" on storage.objects for delete to authenticated
  using (bucket_id = 'report-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
