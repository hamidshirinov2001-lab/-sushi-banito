-- 6.2: originals move to a private bucket; the public bucket takes only resized WebP/AVIF variants,
-- and the server checks every new file's path, type and size. Existing files and their URLs are unchanged
-- (bucket limits and insert policies apply to new uploads only).

-- 1. private bucket for untouched originals (admin-only; no public URL)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-originals', 'product-originals', false, 20971520, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin read product originals" on storage.objects;
drop policy if exists "admin upload product originals" on storage.objects;
drop policy if exists "admin update product originals" on storage.objects;
drop policy if exists "admin delete product originals" on storage.objects;
create policy "admin read product originals" on storage.objects for select to authenticated
  using (bucket_id = 'product-originals' and public.is_admin());
create policy "admin upload product originals" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-originals' and public.is_admin()
    and name ~ '^products/[a-z0-9_-]{1,80}/[a-z0-9]{4,16}/original\.(jpg|png|webp|avif)$');
create policy "admin update product originals" on storage.objects for update to authenticated
  using (bucket_id = 'product-originals' and public.is_admin())
  with check (bucket_id = 'product-originals' and public.is_admin());
create policy "admin delete product originals" on storage.objects for delete to authenticated
  using (bucket_id = 'product-originals' and public.is_admin());

-- 2. public bucket: only the resized variants (≤ 5 MB, WebP/AVIF, fixed file-name pattern)
update storage.buckets set file_size_limit = 5242880, allowed_mime_types = array['image/webp','image/avif']
where id = 'product-images';

drop policy if exists "admin upload product images" on storage.objects;
create policy "admin upload product images" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin()
    and name ~ '^products/[a-z0-9_-]{1,80}/[a-z0-9]{4,16}/w[0-9]{1,4}\.(webp|avif)$');
