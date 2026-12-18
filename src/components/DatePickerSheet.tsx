import React, { useEffect, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { palette } from '@/constants/colors';
import { parseISODate } from '@/lib/format';
import { useTheme } from '@/lib/theme';
import CalendarGrid from './CalendarGrid';
import MyButton from './MyButton';

interface DatePickerSheetProps {
  visible: boolean;
  value: string; // yyyy-mm-dd
  onClose: () => void;
  onSelect: (iso: string) => void;
}

// Bottom sheet pemilih tanggal, gaya sama dengan grid Calendar
export default function DatePickerSheet({
  visible,
  value,
  onClose,
  onSelect,
}: DatePickerSheetProps) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState(value);
  const [monthDate, setMonthDate] = useState(parseISODate(value));

  useEffect(() => {
    if (visible) {
      setDraft(value);
      setMonthDate(parseISODate(value));
    }
  }, [visible, value]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={[styles.sheet, { backgroundColor: colors.dark ? '#101827' : '#FFFFFF' }]}>
        <View style={styles.handle} />
        <Text style={[styles.title, { color: colors.text }]}>Pick a deadline</Text>
        <ScrollView
          style={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
        <CalendarGrid
          monthDate={monthDate}
          selected={draft}
          tasks={[]}
          summitDay={null}
          onSelect={setDraft}
          onChangeMonth={setMonthDate}
        />
        </ScrollView>
        <View style={styles.actions}>
          <View style={styles.actionHalf}>
            <MyButton text="Cancel" btnType="Secondary" action={onClose} />
          </View>
          <View style={styles.actionHalf}>
            <MyButton
              text="Done"
              btnType="Primary"
              action={() => {
                onSelect(draft);
                onClose();
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(2,6,17,0.6)' },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  scroll: { maxHeight: 420 },
  handle: {
    alignSelf: 'center',
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: palette.muted,
    opacity: 0.5,
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: '800', marginBottom: 16 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 18 },
  actionHalf: { flex: 1 },
});
