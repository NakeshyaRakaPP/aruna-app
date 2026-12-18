-- ============================================================
-- Aruna - Perbaikan "permission denied for table profiles"
-- Jalankan file ini SEKALI di Supabase Dashboard -> SQL Editor
-- untuk project yang sudah terlanjur dibuat tanpa grant.
-- Aman dijalankan berulang (idempotent).
-- RLS tetap aktif: user hanya bisa akses baris miliknya sendiri.
-- ============================================================

grant usage on schema public to authenticated;
grant select, insert, update, delete
  on public.profiles, public.categories, public.tasks
  to authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete
  on public.profiles, public.categories, public.tasks
  to service_role;

notify pgrst, 'reload schema';
