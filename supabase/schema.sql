-- ============================================================
-- Aruna - Task Management App
-- Jalankan file ini sekali di Supabase Dashboard -> SQL Editor
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- Tabel profiles: data user (nama, email, foto profil)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text not null default '',
  avatar_url text,
  -- Penanda klaim seed data demo untuk akun ini. Klaim basi
  -- (> 2 menit) dengan tugas masih nol diambil alih app dan
  -- seed dijalankan ulang (pemulihan proses seed terputus).
  demo_seeded_at timestamptz,
  created_at timestamptz not null default now()
);

-- Project lama yang tabelnya sudah ada: kolom penanda ditambahkan
-- tanpa menghapus data apa pun.
alter table public.profiles
  add column if not exists demo_seeded_at timestamptz;

-- ------------------------------------------------------------
-- Tabel categories: kategori tugas milik user
-- ------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  color text not null default '#60A5FA',
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- Tabel tasks: tugas user
-- completed_at diisi saat status jadi Done (untuk Summit Day
-- dan progress di Dashboard), dikosongkan lagi kalau dibuka lagi
-- ------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  title text not null,
  description text,
  priority text not null default 'Medium'
    check (priority in ('High', 'Medium', 'Low')),
  status text not null default 'Todo'
    check (status in ('Todo', 'In Progress', 'Done')),
  due_date date not null default current_date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_due_idx
  on public.tasks (user_id, due_date);
create index if not exists categories_user_idx
  on public.categories (user_id);

-- Nama kategori unik per user, tidak peka huruf besar/kecil dan
-- spasi pinggir: "Work", "work", dan " work " adalah satu kategori.
-- Kategori duplikat lama (nama sama, beda huruf/spasi) digabung ke
-- yang paling dulu dibuat sebelum unique index dipasang, supaya
-- index-nya tidak gagal dibuat. Tugasnya ikut dipindahkan.
with ranked as (
  select id,
         first_value(id) over (
           partition by user_id, lower(trim(name))
           order by created_at, id
         ) as keep_id
  from public.categories
)
update public.tasks t
set category_id = r.keep_id
from ranked r
where t.category_id = r.id and r.id <> r.keep_id;

with ranked as (
  select id,
         first_value(id) over (
           partition by user_id, lower(trim(name))
           order by created_at, id
         ) as keep_id
  from public.categories
)
delete from public.categories c
using ranked r
where c.id = r.id and r.id <> r.keep_id;

create unique index if not exists categories_user_name_unique_idx
  on public.categories (user_id, lower(trim(name)));

-- completed_at harus konsisten dengan status: Done wajib punya
-- waktu selesai, status lain wajib kosong (Summit Day membaca
-- pasangan ini). Data lama yang tidak konsisten dirapikan dulu
-- sebelum constraint dipasang.
update public.tasks
set completed_at = coalesce(completed_at, updated_at, now())
where status = 'Done' and completed_at is null;
update public.tasks
set completed_at = null
where status <> 'Done' and completed_at is not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tasks_completed_at_status_check'
      and conrelid = 'public.tasks'::regclass
  ) then
    alter table public.tasks
      add constraint tasks_completed_at_status_check
      check ((status = 'Done') = (completed_at is not null));
  end if;
end $$;

-- ------------------------------------------------------------
-- Row Level Security: user hanya bisa akses datanya sendiri
-- ------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tasks enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "categories_select_own" on public.categories;
create policy "categories_select_own" on public.categories
  for select using (auth.uid() = user_id);

drop policy if exists "categories_insert_own" on public.categories;
create policy "categories_insert_own" on public.categories
  for insert with check (auth.uid() = user_id);

drop policy if exists "categories_update_own" on public.categories;
create policy "categories_update_own" on public.categories
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "categories_delete_own" on public.categories;
create policy "categories_delete_own" on public.categories
  for delete using (auth.uid() = user_id);

drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks
  for select using (auth.uid() = user_id);

-- Tugas hanya boleh menunjuk kategori milik user yang sama
-- (atau tanpa kategori). Tanpa cek ini, category_id milik user
-- lain bisa ditempelkan ke tugas sendiri.
drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks
  for insert with check (
    auth.uid() = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  );

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks
  for update using (auth.uid() = user_id) with check (
    auth.uid() = user_id
    and (
      category_id is null
      or exists (
        select 1 from public.categories c
        where c.id = category_id and c.user_id = auth.uid()
      )
    )
  );

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks
  for delete using (auth.uid() = user_id);

-- ------------------------------------------------------------
-- Hak akses Data API untuk role authenticated
-- Project Supabase baru tidak otomatis memberi grant ke tabel
-- public, jadi tanpa baris ini app kena "permission denied
-- for table ..." walaupun policy RLS sudah benar. Grant ini
-- hanya membuka pintunya; RLS di atas tetap membatasi user
-- hanya bisa mengakses baris miliknya sendiri.
-- ------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete
  on public.profiles, public.categories, public.tasks
  to authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete
  on public.profiles, public.categories, public.tasks
  to service_role;

-- ------------------------------------------------------------
-- Trigger: profil otomatis dibuat saat user baru register
-- (app juga membuat profil sendiri sebagai cadangan)
-- ------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- Storage bucket avatars untuk foto profil
-- Public read, tulis hanya folder milik sendiri (<user_id>/...)
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own" on storage.objects
  for update using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own" on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
