-- ============================================================
-- Aruna - Migrasi seed demo + integritas data
-- Jalankan file ini SEKALI di Supabase Dashboard -> SQL Editor
-- untuk project yang SUDAH berjalan (project baru cukup
-- menjalankan schema.sql terbaru, isinya sudah termasuk ini).
-- Aman dijalankan berulang (idempotent), tidak menghapus data.
--
-- Isi:
-- 1. profiles.demo_seeded_at: penanda klaim seed demo. Klaim
--    basi (> 2 menit) dengan tugas masih nol diambil alih app
--    dan seed dijalankan ulang (pemulihan seed terputus).
-- 2. Nama kategori unik per user (tidak peka huruf besar/kecil).
-- 3. completed_at konsisten dengan status Done.
-- 4. Tugas hanya boleh memakai kategori milik user yang sama.
-- ============================================================

alter table public.profiles
  add column if not exists demo_seeded_at timestamptz;

-- Akun demo yang sudah punya tugas dianggap sudah pernah di-seed,
-- supaya hapus-semua sesudah migrasi tidak memicu seed ulang.
-- HANYA profil demo yang ditandai; akun biasa tidak pernah
-- menerima penanda seed.
update public.profiles p
set demo_seeded_at = now()
where p.demo_seeded_at is null
  and lower(trim(p.email)) = 'demo@aruna.app'
  and exists (select 1 from public.tasks t where t.user_id = p.id);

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

notify pgrst, 'reload schema';
