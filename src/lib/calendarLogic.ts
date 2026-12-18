import { parseISODate, toISODate, todayISO } from './format';
import type { Task } from './types';

// Tanggal terpilih awal selalu hari ini (lokal), dan bulan yang
// ditampilkan selalu bulan tanggal terpilih itu — pill terpilih,
// daftar tugas, dan judul bulan tidak boleh berbeda hari/bulan.
export function defaultSelectedDate(today: string = todayISO()): string {
  return today;
}

export function viewedMonthForSelected(selected: string): Date {
  const date = parseISODate(selected);
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

// Pindah bulan tampilan: tanggal terpilih ikut pindah ke hari yang
// sama di bulan tujuan (di-clamp ke akhir bulan), supaya daftar
// tugas dan strip minggu tetap koheren dengan grid bulan.
export function clampSelectedToMonth(selected: string, monthDate: Date): string {
  const day = parseISODate(selected).getDate();
  const lastDay = new Date(
    monthDate.getFullYear(),
    monthDate.getMonth() + 1,
    0
  ).getDate();
  return toISODate(
    new Date(monthDate.getFullYear(), monthDate.getMonth(), Math.min(day, lastDay))
  );
}

// Summit Day bulan yang ditampilkan: hari dengan tugas Done
// terbanyak berdasarkan completed_at DI BULAN ITU. Tidak ada
// fallback ke hari ini/deadline; tanpa penyelesaian di bulan itu
// hasilnya null (legenda tidak ditampilkan). Seri dimenangkan
// hari paling awal supaya hasilnya deterministik.
export function findSummitDay(tasks: Task[], monthDate: Date): string | null {
  const counts = new Map<string, number>();
  tasks.forEach((task) => {
    if (task.status !== 'Done' || !task.completed_at) return;
    const completed = new Date(task.completed_at);
    if (Number.isNaN(completed.getTime())) return;
    if (
      completed.getFullYear() !== monthDate.getFullYear() ||
      completed.getMonth() !== monthDate.getMonth()
    ) {
      return;
    }
    const iso = toISODate(completed);
    counts.set(iso, (counts.get(iso) ?? 0) + 1);
  });
  let best: string | null = null;
  let bestCount = 0;
  Array.from(counts.keys())
    .sort()
    .forEach((iso) => {
      const count = counts.get(iso) ?? 0;
      if (count > bestCount) {
        best = iso;
        bestCount = count;
      }
    });
  return bestCount > 0 ? best : null;
}
