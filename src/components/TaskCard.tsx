import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { palette, priorityMeta, statusMeta } from '@/constants/colors';
import { formatDayLabel, isOverdue } from '@/lib/format';
import { useTheme } from '@/lib/theme';
import type { Task } from '@/lib/types';
import Chip from './Chip';
import MoonStatus from './MoonStatus';

interface TaskCardProps {
  task: Task;
  onPress: () => void;
  onCycleStatus: () => void;
  showDate?: boolean;
}

// Tap badan kartu -> Task Detail, tap fase bulan -> ganti status
export default function TaskCard({ task, onPress, onCycleStatus, showDate }: TaskCardProps) {
  const { colors } = useTheme();
  const priority = priorityMeta[task.priority];
  const status = statusMeta[task.status];
  const overdue = isOverdue(task.due_date, task.status);
  const done = task.status === 'Done';

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.cardSoft, borderColor: colors.border }]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <View style={[styles.accent, { backgroundColor: priority.color }]} />
      <View style={styles.body}>
        <Text
          style={[
            styles.title,
            { color: colors.text },
            done && styles.titleDone,
          ]}
          numberOfLines={2}
        >
          {task.title}
        </Text>
        <View style={styles.metaRow}>
          <Chip text={task.priority} bg={priority.bg} color={priority.text} />
          <Chip text={task.status} bg={status.bg} color={status.text} />
          {task.categories ? (
            <View style={styles.category}>
              <View
                style={[styles.dot, { backgroundColor: task.categories.color }]}
              />
              <Text style={[styles.categoryText, { color: colors.muted }]}>
                {task.categories.name}
              </Text>
            </View>
          ) : null}
        </View>
        {showDate ? (
          <View style={styles.dateRow}>
            <Ionicons
              name="time-outline"
              size={14}
              color={overdue ? palette.danger : colors.muted}
            />
            <Text
              style={[
                styles.dateText,
                { color: overdue ? palette.danger : colors.muted },
                overdue && styles.dateOverdue,
              ]}
            >
              {overdue ? 'Overdue · ' : ''}
              {formatDayLabel(task.due_date)}
            </Text>
          </View>
        ) : null}
      </View>
      <MoonStatus status={task.status} onPress={onCycleStatus} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 14,
    paddingRight: 16,
    paddingLeft: 18,
    gap: 12,
  },
  accent: {
    position: 'absolute',
    left: 0,
    top: 14,
    bottom: 14,
    width: 4,
    borderRadius: 4,
  },
  body: { flex: 1, gap: 8 },
  title: { fontSize: 15.5, fontWeight: '700' },
  titleDone: { textDecorationLine: 'line-through', opacity: 0.55 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  category: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 2 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  categoryText: { fontSize: 12.5 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dateText: { fontSize: 12.5 },
  dateOverdue: { fontWeight: '700' },
});
