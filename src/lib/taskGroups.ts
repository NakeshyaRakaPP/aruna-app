import { formatDayLabel, todayISO } from './format';
import type { Task } from './types';

export interface TaskGroup {
  label: string;
  tasks: Task[];
}

// Pengelompokan daftar tugas: grup tanggal mendatang mengikuti arah
// sort (asc = deadline terdekat dulu, desc = terjauh dulu), grup
// "Earlier" selalu paling bawah dengan urutan internal mengikuti
// arah sort yang sama. Kunci grup adalah due_date, bukan label,
// supaya tanggal sama di tahun berbeda tidak menyatu.
export function groupTasksByDate(
  tasks: Task[],
  sortAsc: boolean,
  today: string = todayISO()
): [string, TaskGroup][] {
  const direction = sortAsc ? 1 : -1;
  const sorted = [...tasks].sort((a, b) => {
    const byDate = a.due_date.localeCompare(b.due_date);
    if (byDate !== 0) return byDate * direction;
    return a.title.localeCompare(b.title);
  });
  const upcoming = sorted.filter((t) => t.due_date >= today);
  const earlier = sorted.filter((t) => t.due_date < today);
  const map = new Map<string, TaskGroup>();
  upcoming.forEach((task) => {
    if (!map.has(task.due_date)) {
      map.set(task.due_date, { label: formatDayLabel(task.due_date), tasks: [] });
    }
    map.get(task.due_date)!.tasks.push(task);
  });
  const entries = Array.from(map.entries());
  if (earlier.length > 0) {
    entries.push(['earlier', { label: 'Earlier', tasks: earlier }]);
  }
  return entries;
}
