const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
export const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// yyyy-mm-dd dari tanggal lokal (bukan UTC, supaya "hari ini" tidak geser)
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

// "Sunday, Dec 13"
export function formatDayLabel(iso: string): string {
  const date = parseISODate(iso);
  return `${DAY_NAMES[date.getDay()]}, ${MONTH_NAMES[date.getMonth()]} ${date.getDate()}`;
}

// "Sunday, 13 Dec 2026"
export function formatFullDate(iso: string): string {
  const date = parseISODate(iso);
  return `${DAY_NAMES[date.getDay()]}, ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

// "Dec 12, 2026". Tanggal-saja dibaca sebagai tanggal lokal;
// timestamp (created_at/completed_at) dikonversi ke tanggal lokal
// perangkat, bukan dipotong di UTC-nya, supaya tidak geser sehari.
export function formatShortDate(iso: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? parseISODate(iso)
    : new Date(iso);
  return `${MONTH_NAMES[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

// Validasi tanggal kalender sungguhan: format yyyy-mm-dd saja tidak
// cukup, 2026-02-30 harus ditolak (Date.parse menormalkannya jadi
// 2 Mar, jadi komponennya dicek bolak-balik).
export function isValidISODate(iso: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

// Due Soon hanya jendela hari ini..besok. Tugas yang sudah lewat
// deadline itu Overdue, bukan Due Soon.
export function isDueSoon(
  iso: string,
  status: string,
  today: string = todayISO()
): boolean {
  return status !== 'Done' && iso >= today && iso <= addDaysISO(today, 1);
}

export function groupLabel(iso: string): string {
  const today = todayISO();
  if (iso < today) return 'Earlier';
  if (iso === today) return 'Today';
  if (iso === addDaysISO(today, 1)) return 'Tomorrow';
  return formatDayLabel(iso);
}

export function isOverdue(iso: string, status: string): boolean {
  return iso < todayISO() && status !== 'Done';
}

export function greetingByHour(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Good morning';
  if (hour < 15) return 'Good afternoon';
  if (hour < 19) return 'Good evening';
  return 'Good night';
}
