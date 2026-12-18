import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { palette, priorityMeta } from '@/constants/colors';
import { MONTH_FULL, parseISODate, toISODate, todayISO } from '@/lib/format';
import { useTheme } from '@/lib/theme';
import type { Task } from '@/lib/types';

export { findSummitDay } from '@/lib/calendarLogic';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface CalendarGridProps {
  monthDate: Date; // tanggal apa pun di bulan yang ditampilkan
  selected: string; // yyyy-mm-dd
  tasks: Task[];
  summitDay: string | null; // yyyy-mm-dd hari tugas selesai terbanyak
  onSelect: (iso: string) => void;
  onChangeMonth: (date: Date) => void;
}

// Grid kalender bulanan: titik prioritas di bawah tanggal cocok persis
// dengan tugas di tanggal itu, lingkaran emas = Summit Day.
export default function CalendarGrid({
  monthDate,
  selected,
  tasks,
  summitDay,
  onSelect,
  onChangeMonth,
}: CalendarGridProps) {
  const { colors } = useTheme();
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = firstDay.getDay(); // Minggu = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = todayISO();

  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toISODate(new Date(year, month, d)));
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const dotsFor = (iso: string) =>
    tasks
      .filter((t) => t.due_date === iso)
      .slice(0, 3)
      .map((t) => priorityMeta[t.priority].color);

  const moveMonth = (delta: number) =>
    onChangeMonth(new Date(year, month + delta, 1));

  return (
    <View>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => moveMonth(-1)} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.monthTitle, { color: colors.text }]}>
          {MONTH_FULL[month]} {year}
        </Text>
        <TouchableOpacity onPress={() => moveMonth(1)} hitSlop={10}>
          <Ionicons name="chevron-forward" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.weekRow}>
        {WEEKDAYS.map((day, i) => (
          <Text key={i} style={[styles.weekday, { color: colors.muted }]}>
            {day}
          </Text>
        ))}
      </View>

      <View style={styles.grid}>
        {cells.map((iso, i) => {
          if (!iso) return <View key={i} style={styles.cell} />;
          const isSelected = iso === selected;
          const isSummit = iso === summitDay;
          const isToday = iso === today;
          return (
            <TouchableOpacity
              key={i}
              style={styles.cell}
              onPress={() => onSelect(iso)}
              activeOpacity={0.75}
            >
              <View
                style={[
                  styles.dayCircle,
                  isSummit && styles.summitCircle,
                  isSelected && styles.selectedCircle,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    { color: colors.text },
                    isSummit && styles.summitText,
                    isToday && !isSummit && styles.todayText,
                  ]}
                >
                  {parseISODate(iso).getDate()}
                </Text>
              </View>
              <View style={styles.dots}>
                {dotsFor(iso).map((color, j) => (
                  <View key={j} style={[styles.dot, { backgroundColor: color }]} />
                ))}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginBottom: 14,
  },
  monthTitle: { fontFamily: 'ADLaMDisplay_400Regular',  fontSize: 20, fontWeight: '800' },
  weekRow: { flexDirection: 'row', marginBottom: 6 },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12.5,
    fontWeight: '700',
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: `${100 / 7}%`,
    alignItems: 'center',
    paddingVertical: 4,
  },
  dayCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedCircle: {
    borderWidth: 2,
    borderColor: palette.teal,
    shadowColor: palette.teal,
    shadowOpacity: 0.6,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  summitCircle: { backgroundColor: palette.gold },
  dayText: { fontSize: 15.5, fontWeight: '600' },
  summitText: { color: '#422006', fontWeight: '800' },
  todayText: { color: palette.teal, fontWeight: '800' },
  dots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 2 },
  dot: { width: 5.5, height: 5.5, borderRadius: 3 },
});
