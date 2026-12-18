import type { Priority, TaskStatus } from '@/lib/types';

// Palet Aruna: dunia gunung malam, teal + emas, chip pastel
export const palette = {
  navy: '#0B1220',
  navySoft: '#101827',
  card: '#1E293B',
  cardSoft: 'rgba(30,41,59,0.82)',
  border: 'rgba(148,163,184,0.22)',
  teal: '#2DD4BF',
  tealDeep: '#14B8A6',
  mint: '#5EEAD4',
  gold: '#FACC15',
  goldSoft: '#FDE68A',
  cream: '#FFF6E5',
  text: '#F8FAFC',
  muted: '#94A3B8',
  danger: '#F87171',
};

export interface ThemeColors {
  dark: boolean;
  bg: string;
  card: string;
  cardSoft: string;
  border: string;
  text: string;
  muted: string;
  input: string;
  nav: string;
}

export const darkColors: ThemeColors = {
  dark: true,
  bg: palette.navy,
  card: palette.card,
  cardSoft: palette.cardSoft,
  border: palette.border,
  text: palette.text,
  muted: palette.muted,
  input: 'rgba(30,41,59,0.9)',
  nav: '#0A0F1C',
};

export const lightColors: ThemeColors = {
  dark: false,
  bg: '#EAF2F5',
  card: '#FFFFFF',
  cardSoft: 'rgba(255,255,255,0.92)',
  border: 'rgba(15,23,42,0.10)',
  text: '#0F172A',
  muted: '#64748B',
  input: '#FFFFFF',
  nav: '#FFFFFF',
};

export const priorityMeta: Record<
  Priority,
  { color: string; bg: string; text: string }
> = {
  High: { color: '#FB7185', bg: '#FDA4AF', text: '#881337' },
  Medium: { color: '#FBBF24', bg: '#FDE68A', text: '#78350F' },
  Low: { color: '#34D399', bg: '#6EE7B7', text: '#064E3B' },
};

export const statusMeta: Record<
  TaskStatus,
  { color: string; bg: string; text: string }
> = {
  Todo: { color: '#94A3B8', bg: '#CBD5E1', text: '#1E293B' },
  'In Progress': { color: '#38BDF8', bg: '#BAE6FD', text: '#0C4A6E' },
  Done: { color: '#2DD4BF', bg: '#5EEAD4', text: '#042F2E' },
};

export const categorySwatches = [
  '#60A5FA', // biru
  '#FACC15', // kuning
  '#A78BFA', // ungu
  '#34D399', // hijau
  '#FB7185', // pink
  '#2DD4BF', // teal
  '#F97316', // oranye
  '#F472B6', // magenta
];
