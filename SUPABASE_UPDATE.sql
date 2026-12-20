-- Rumah Topung: pembaruan database untuk website versi terbaru.
-- Jalankan di Supabase > SQL Editor SETELAH SUPABASE_SCHEMA.sql. Aman dijalankan berulang kali.

-- 1. Kolom wilayah terapis dan pengaturan mitra
alter table public.therapists add column if not exists prov text;
alter table public.therapists add column if not exists kota text;
alter table public.therapists add column if not exists kec text;
alter table public.site_settings add column if not exists pdisc numeric not null default 10;
alter table public.site_settings add column if not exists pfee integer not null default 500000;

-- 2. Status "pending" untuk pendaftaran terapis baru dari website
alter table public.therapists drop constraint if exists therapists_status_check;
alter table public.therapists add constraint therapists_status_check
  check (status in ('verified','review','rejected','pending'));

-- 3. Pengunjung boleh MENGIRIM pendaftaran (hanya berstatus pending), tidak boleh membaca atau mengubahnya
drop policy if exists "public submit therapist" on public.therapists;
create policy "public submit therapist" on public.therapists
  for insert to anon, authenticated with check (status = 'pending');

-- 4. Penyimpanan foto (Storage): semua orang boleh melihat, hanya admin yang boleh mengunggah
insert into storage.buckets (id, name, public) values ('site-images', 'site-images', true)
  on conflict (id) do update set public = true;
drop policy if exists "public read site images" on storage.objects;
create policy "public read site images" on storage.objects
  for select using (bucket_id = 'site-images');
drop policy if exists "admins upload site images" on storage.objects;
create policy "admins upload site images" on storage.objects
  for insert to authenticated with check (bucket_id = 'site-images' and public.is_site_admin());
drop policy if exists "admins update site images" on storage.objects;
create policy "admins update site images" on storage.objects
  for update to authenticated using (bucket_id = 'site-images' and public.is_site_admin());
drop policy if exists "admins delete site images" on storage.objects;
create policy "admins delete site images" on storage.objects
  for delete to authenticated using (bucket_id = 'site-images' and public.is_site_admin());

-- 5. Jadikan akun ini admin. Akunnya harus sudah dibuat dulu di Authentication > Users.
--    Kalau belum ada, baris ini tidak melakukan apa-apa; jalankan lagi setelah akunnya dibuat.
insert into public.admin_users (user_id, email)
select id, email from auth.users where email = 'fazilbisnis@gmail.com'
on conflict (user_id) do nothing;
