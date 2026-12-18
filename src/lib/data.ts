import { completedAtFor } from './cycleStatusCore';
import { addDaysISO, todayISO } from './format';
import { supabase } from './supabase';
import type { Category, Profile, Task, TaskStatus } from './types';

export type PrepareResult = {
  profile: Profile | null;
  error: string | null;
};

// Pastikan profil user ada (dibuat saat register, atau login pertama).
// Error dikembalikan, bukan ditelan, supaya kegagalan terlihat.
const AUTH_MISSING = /auth session missing|session.*(missing|not found)|jwt.*missing/i;

export async function ensureProfileWithError(): Promise<PrepareResult> {
  // Tanpa sesi (mis. layar lama masih load sesudah logout / back):
  // no-op diam-diam. Ini bukan error dan tidak boleh jadi banner
  // merah di Login.
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { profile: null, error: null };
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError) {
    if (AUTH_MISSING.test(userError.message))
      return { profile: null, error: null };
    return { profile: null, error: userError.message };
  }
  if (!user) return { profile: null, error: null };

  const { data: existing, error: selectError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .maybeSingle();
  if (selectError) return { profile: null, error: selectError.message };
  if (existing) return { profile: existing as Profile, error: null };

  const name =
    (user.user_metadata?.name as string) ||
    user.email?.split('@')[0] ||
    'Aruna User';
  const { data, error } = await supabase
    .from('profiles')
    .upsert({ id: user.id, name, email: user.email ?? '' })
    .select()
    .single();
  if (error) return { profile: null, error: error.message };
  return { profile: data as Profile, error: null };
}

export async function ensureProfile(): Promise<Profile | null> {
  const { profile, error } = await ensureProfileWithError();
  if (error) console.error('ensureProfile gagal:', error);
  return profile;
}

// Data demo HANYA untuk akun demo. Akun yang baru register mulai
// benar-benar kosong: tanpa task, tanpa kategori.
export const DEMO_EMAIL = 'demo@aruna.app';

export function isDemoAccount(email: string | null | undefined): boolean {
  return (email ?? '').trim().toLowerCase() === DEMO_EMAIL;
}

const seedCategories = [
  { name: 'Work', color: '#60A5FA' },
  { name: 'Personal', color: '#FACC15' },
  { name: 'Study', color: '#A78BFA' },
  { name: 'Shopping', color: '#34D399' },
];

// Data demo relatif terhadap hari ini, supaya Dashboard selalu hidup:
// total 11, done 7 (64%), pending 4. Buy fish food = Todo di semua layar.
// Mengembalikan pesan error, atau null kalau seed berhasil.
// Kategori yang sudah ada dipakai ulang (dicocokkan per nama),
// yang belum ada dibuat, jadi seed aman dijalankan ulang.
async function seedDemoData(userId: string): Promise<string | null> {
  const { data: existing, error: existingError } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', userId);
  if (existingError) return existingError.message;

  const categories: Category[] = [...((existing as Category[]) ?? [])];
  const sameName = (a: string, b: string) =>
    a.trim().toLowerCase() === b.trim().toLowerCase();
  const missing = seedCategories.filter(
    (seed) => !categories.some((c) => sameName(c.name, seed.name))
  );
  if (missing.length > 0) {
    const { data: created, error } = await supabase
      .from('categories')
      .insert(missing.map((c) => ({ ...c, user_id: userId })))
      .select();
    if (error) {
      // Seed bersamaan bisa menabrak unique index nama kategori;
      // ambil ulang daftarnya, yang sudah terbuat dipakai ulang.
      const { data: refetched, error: refetchError } = await supabase
        .from('categories')
        .select('*')
        .eq('user_id', userId);
      if (refetchError) return error.message;
      categories.length = 0;
      categories.push(...((refetched as Category[]) ?? []));
      if (
        seedCategories.some(
          (seed) => !categories.some((c) => sameName(c.name, seed.name))
        )
      ) {
        return error.message;
      }
    } else {
      categories.push(...((created as Category[]) ?? []));
    }
  }

  const byName = (name: string) =>
    categories.find((c: Category) => sameName(c.name, name))?.id ?? null;
  const today = todayISO();
  const doneAt = (daysAgo: number) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    date.setHours(16, 0, 0, 0);
    return date.toISOString();
  };

  const tasks = [
    // pending (4)
    {
      title: 'Write the weekly report',
      description:
        "Write this week's progress report: summary of finished work, blockers, and next week's plan. Send it to the team group before 17:00.",
      category_id: byName('Work'),
      priority: 'High',
      status: 'In Progress',
      due_date: today,
      completed_at: null,
    },
    {
      title: 'Buy fish food',
      description: 'Fish food is almost out, buy one pack at the pet shop.',
      category_id: byName('Personal'),
      priority: 'Low',
      status: 'Todo',
      due_date: today,
      completed_at: null,
    },
    {
      title: 'Aruna design approval',
      description: 'Present the Aruna Figma design to the lecturer for approval.',
      category_id: byName('Study'),
      priority: 'High',
      status: 'Todo',
      due_date: addDaysISO(today, 1),
      completed_at: null,
    },
    {
      title: 'Team meeting',
      description: 'Weekly sync with the team about the project progress.',
      category_id: byName('Work'),
      priority: 'Low',
      status: 'Todo',
      due_date: addDaysISO(today, 1),
      completed_at: null,
    },
    // done (7), tersebar seminggu ke belakang; 3 selesai di hari yang sama
    // supaya Summit Day di Calendar punya hari pemenang yang jelas
    {
      title: 'Submit the SIM assignment',
      description: 'Upload the assignment file to the class drive.',
      category_id: byName('Study'),
      priority: 'Medium',
      status: 'Done',
      due_date: addDaysISO(today, -2),
      completed_at: doneAt(2),
    },
    {
      title: 'Review class notes',
      description: 'Re-read the Mobile Programming notes from last week.',
      category_id: byName('Study'),
      priority: 'Medium',
      status: 'Done',
      due_date: addDaysISO(today, -2),
      completed_at: doneAt(2),
    },
    {
      title: 'Clean the fish pond',
      description: 'Change the water and clean the filter.',
      category_id: byName('Personal'),
      priority: 'Low',
      status: 'Done',
      due_date: addDaysISO(today, -2),
      completed_at: doneAt(2),
    },
    {
      title: 'Prepare presentation slides',
      description: 'Slides for the group presentation.',
      category_id: byName('Work'),
      priority: 'High',
      status: 'Done',
      due_date: addDaysISO(today, -3),
      completed_at: doneAt(3),
    },
    {
      title: 'Buy notebook and pens',
      description: 'Stationery for the new semester.',
      category_id: byName('Shopping'),
      priority: 'Low',
      status: 'Done',
      due_date: addDaysISO(today, -4),
      completed_at: doneAt(4),
    },
    {
      title: 'Morning run',
      description: 'Easy 3 km run around the neighborhood.',
      category_id: byName('Personal'),
      priority: 'Medium',
      status: 'Done',
      due_date: addDaysISO(today, -5),
      completed_at: doneAt(5),
    },
    {
      title: 'Update project documentation',
      description: 'Write down the latest changes in the README.',
      category_id: byName('Work'),
      priority: 'Medium',
      status: 'Done',
      due_date: addDaysISO(today, -6),
      completed_at: doneAt(6),
    },
  ];

  const { error: tasksError } = await supabase
    .from('tasks')
    .insert(tasks.map((t) => ({ ...t, user_id: userId })));
  return tasksError ? tasksError.message : null;
}

// Promise persiapan per user: panggilan bersamaan untuk user yang
// sama berbagi satu promise, tapi user lain (habis logout/login
// akun berbeda) tidak pernah menerima hasil user sebelumnya.
const preparingByUser = new Map<string, Promise<PrepareResult>>();

// Klaim hak seed secara atomik: update ... where demo_seeded_at
// is null returning. Hanya SATU pemanggil (tab/perangkat mana
// pun) yang mendapat baris kembali; pemanggil itulah yang
// men-seed. Tab lain yang kalah klaim tidak men-seed, jadi data
// demo tidak dobel walau dua tab login bersamaan.
type SeedClaim =
  | { kind: 'claimed'; claimedAt: string }
  | { kind: 'already-claimed' }
  // Kolom penanda belum ada (migrasi supabase/
  // fix-seed-and-integrity.sql belum dijalankan di project lama):
  // klaim atomik tidak mungkin, perilaku lama (cek task ada atau
  // tidak) tetap jalan sampai migrasinya dijalankan. Di keadaan
  // ini seed bersamaan dari dua tab masih bisa dobel; itu batas
  // yang diketahui dan hilang sesudah migrasi.
  | { kind: 'pre-migration' }
  | { kind: 'error'; message: string };

async function claimDemoSeed(userId: string): Promise<SeedClaim> {
  const claimedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from('profiles')
    .update({ demo_seeded_at: claimedAt })
    .eq('id', userId)
    .is('demo_seeded_at', null)
    .select('id');
  if (error) {
    if (/demo_seeded_at/i.test(error.message)) return { kind: 'pre-migration' };
    return { kind: 'error', message: error.message };
  }
  return data && data.length > 0
    ? { kind: 'claimed', claimedAt }
    : { kind: 'already-claimed' };
}

// Klaim yang lebih tua dari ini tapi tugasnya masih nol dianggap
// klaim basi: pemenang klaim crash/tertutup di antara klaim dan
// seed, jadi akun demo tidak boleh kosong selamanya. Batasnya
// cukup longgar di atas waktu seed normal (beberapa insert).
export const STALE_SEED_CLAIM_MS = 2 * 60 * 1000;

export function isStaleSeedClaim(
  seededAt: string | null | undefined,
  now: number = Date.now()
): boolean {
  if (!seededAt) return false;
  const claimedAt = Date.parse(seededAt);
  // Timestamp tidak terbaca tidak bisa dibuktikan masih segar;
  // re-claim tetap atomik (where nilai lama) dan hanya jalan
  // kalau tugasnya nol, jadi aman diperlakukan basi.
  if (Number.isNaN(claimedAt)) return true;
  return now - claimedAt > STALE_SEED_CLAIM_MS;
}

// Re-claim klaim basi secara atomik: update hanya baris yang
// demo_seeded_at-nya masih persis nilai basi yang kita baca.
// Hanya satu pemanggil yang mendapat baris kembali.
async function reclaimStaleDemoSeed(
  userId: string,
  staleClaimedAt: string
): Promise<SeedClaim> {
  const claimedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from('profiles')
    .update({ demo_seeded_at: claimedAt })
    .eq('id', userId)
    .eq('demo_seeded_at', staleClaimedAt)
    .select('id');
  if (error) return { kind: 'error', message: error.message };
  return data && data.length > 0
    ? { kind: 'claimed', claimedAt }
    : { kind: 'already-claimed' };
}

// Seed gagal sesudah klaim: lepaskan klaim (hanya baris dengan
// nilai klaim kita sendiri) supaya percobaan berikutnya bisa
// men-seed lagi, bukan terkunci kosong selamanya.
async function releaseDemoSeedClaim(
  userId: string,
  claimedAt: string
): Promise<string | null> {
  const { error } = await supabase
    .from('profiles')
    .update({ demo_seeded_at: null })
    .eq('id', userId)
    .eq('demo_seeded_at', claimedAt);
  return error ? error.message : null;
}

async function demoTaskCount(userId: string): Promise<{
  count: number;
  error: string | null;
}> {
  const { data, error } = await supabase
    .from('tasks')
    .select('id')
    .eq('user_id', userId)
    .limit(1);
  if (error) return { count: 0, error: error.message };
  return { count: data?.length ?? 0, error: null };
}

// Dipanggil sebelum layar mengambil data: profil, plus seed data demo
// khusus akun demo. Penandanya profiles.demo_seeded_at, diklaim
// atomik sebelum insert. Klaim segar (<= 2 menit) atau akun yang
// sudah punya tugas tidak di-seed lagi. Klaim basi (> 2 menit)
// dengan tugas masih nol berarti pemenang klaim crash di antara
// klaim dan seed: klaim diambil alih atomik dan seed dijalankan,
// supaya akun demo tidak kosong selamanya. Akun demo lama yang
// sudah punya tugas sebelum penanda ada dianggap sudah pernah
// di-seed (klaimnya langsung jadi penanda, tanpa insert). Akun
// selain demo tidak pernah di-seed: register baru mulai kosong.
export async function prepareUser(): Promise<PrepareResult> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const userId = session?.user?.id;
  if (!userId) return { profile: null, error: null };

  const existing = preparingByUser.get(userId);
  if (existing) return existing;

  const run = (async (): Promise<PrepareResult> => {
    const { profile, error } = await ensureProfileWithError();
    if (!profile) {
      if (error) console.error('prepareUser gagal:', error);
      return { profile: null, error };
    }
    if (!isDemoAccount(profile.email)) {
      return { profile, error: null };
    }

    let claim: SeedClaim;
    if (profile.demo_seeded_at) {
      // Sudah ada penanda: hanya klaim basi dengan tugas nol yang
      // boleh diambil alih. Klaim segar = tab lain sedang
      // men-seed; tugas ada = seed sudah pernah berhasil.
      if (!isStaleSeedClaim(profile.demo_seeded_at)) {
        return { profile, error: null };
      }
      const { count, error: countError } = await demoTaskCount(profile.id);
      if (countError) {
        console.error('prepareUser gagal cek task:', countError);
        return { profile, error: countError };
      }
      if (count > 0) return { profile, error: null };
      claim = await reclaimStaleDemoSeed(profile.id, profile.demo_seeded_at);
    } else {
      claim = await claimDemoSeed(profile.id);
    }
    if (claim.kind === 'error') {
      console.error('Klaim seed demo gagal:', claim.message);
      return { profile, error: claim.message };
    }
    if (claim.kind === 'already-claimed') {
      // Tab/perangkat lain sedang (atau sudah) men-seed. Tunggu
      // sebentar sampai tugasnya muncul supaya layar ini tidak
      // menampilkan kosong palsu; berhenti begitu ada tugas.
      for (let attempt = 0; attempt < 4; attempt++) {
        const { count } = await demoTaskCount(profile.id);
        if (count > 0) break;
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
      return { profile, error: null };
    }

    const { count, error: countError } = await demoTaskCount(profile.id);
    if (countError) {
      console.error('prepareUser gagal cek task:', countError);
      if (claim.kind === 'claimed') {
        await releaseDemoSeedClaim(profile.id, claim.claimedAt);
      }
      return { profile, error: countError };
    }
    if (count > 0) {
      // Sudah ada tugas: seed lama sebelum penanda ada. Klaim di
      // atas sudah mengisi penandanya (pre-migration: tidak ada
      // penanda, perilaku lama), tidak ada insert baru.
      return { profile, error: null };
    }
    const seedError = await seedDemoData(profile.id);
    if (seedError) {
      console.error('Seed data demo gagal:', seedError);
      if (claim.kind === 'claimed') {
        const releaseError = await releaseDemoSeedClaim(
          profile.id,
          claim.claimedAt
        );
        if (releaseError) {
          console.error('Gagal melepas klaim seed demo:', releaseError);
        }
      }
      return { profile, error: seedError };
    }
    return { profile, error: null };
  })();

  const tracked = run.finally(() => {
    if (preparingByUser.get(userId) === tracked) {
      preparingByUser.delete(userId);
    }
  });
  preparingByUser.set(userId, tracked);
  return tracked;
}

export type FetchResult<T> = { data: T[]; error: string | null };

// Error fetch dikembalikan, bukan ditelan jadi daftar kosong:
// layar menampilkan pesan + tombol coba lagi, bukan "tidak ada
// tugas" padahal jaringannya yang gagal.
export async function fetchCategories(): Promise<FetchResult<Category>> {
  const { profile, error: prepareError } = await prepareUser();
  if (!profile) return { data: [], error: prepareError };
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('created_at', { ascending: true });
  if (error) return { data: [], error: error.message };
  const rows = (data as Category[]) ?? [];
  // Kegagalan persiapan (mis. seed) yang membuat daftar kosong
  // tetap dilaporkan sebagai error, bukan "tidak ada kategori".
  return { data: rows, error: rows.length === 0 ? prepareError : null };
}

export async function fetchTasks(): Promise<FetchResult<Task>> {
  const { profile, error: prepareError } = await prepareUser();
  if (!profile) return { data: [], error: prepareError };
  const { data, error } = await supabase
    .from('tasks')
    .select('*, categories(name, color)')
    .order('due_date', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) return { data: [], error: error.message };
  const rows = (data as Task[]) ?? [];
  return { data: rows, error: rows.length === 0 ? prepareError : null };
}

// nextStatus + completedAtFor tinggal di cycleStatusCore (murni,
// bisa diuji); diekspor ulang dari sini untuk pemanggil lama.
export { completedAtFor, nextStatus } from './cycleStatusCore';

export async function updateTaskStatus(task: Task, status: TaskStatus) {
  const { data, error } = await supabase
    .from('tasks')
    .update({
      status,
      completed_at: completedAtFor(task.status, task.completed_at, status),
      updated_at: new Date().toISOString(),
    })
    .eq('id', task.id)
    .select('id');
  if (error) return error;
  // Update 0 baris (tugas sudah terhapus / bukan milik user ini)
  // bukan sukses: tanpa cek ini UI optimistis mengira tersimpan.
  if (!data || data.length === 0) {
    return { message: 'This task no longer exists.' };
  }
  return null;
}

// Upload foto profil: ekstensi + content type mengikuti aset yang
// dipilih (png/webp tidak lagi menyamar jadi .jpg), dan kegagalan
// update avatar_url dikembalikan, bukan ditelan.
export async function uploadAvatar(
  userId: string,
  asset: { base64?: string | null; mimeType?: string; fileName?: string | null },
  decode: (base64: string) => ArrayBuffer
): Promise<{ avatarUrl: string | null; error: string | null }> {
  if (!asset.base64) return { avatarUrl: null, error: 'No image data.' };
  const mime = asset.mimeType ?? 'image/jpeg';
  const extFromMime: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'image/heif': 'heif',
    'image/gif': 'gif',
  };
  const extFromName = asset.fileName?.split('.').pop()?.toLowerCase();
  const ext =
    extFromMime[mime] ??
    (extFromName && /^[a-z0-9]{2,5}$/.test(extFromName) ? extFromName : 'jpg');
  const path = `${userId}/avatar.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, decode(asset.base64), { contentType: mime, upsert: true });
  if (uploadError) return { avatarUrl: null, error: uploadError.message };
  const {
    data: { publicUrl },
  } = supabase.storage.from('avatars').getPublicUrl(path);
  const avatarUrl = `${publicUrl}?v=${Date.now()}`;
  const { data: updated, error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', userId)
    .select('id');
  if (updateError) return { avatarUrl: null, error: updateError.message };
  if (!updated || updated.length === 0) {
    return { avatarUrl: null, error: 'Your profile could not be found.' };
  }
  return { avatarUrl, error: null };
}
