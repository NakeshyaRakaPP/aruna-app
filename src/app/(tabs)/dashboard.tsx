import { Ionicons } from '@expo/vector-icons';
import { confirmAction } from '@/components/ConfirmDialog';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  Image,
  ImageBackground,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorState, LoadingUi, MountainTrail, TaskCard } from '@/components';
import { palette } from '@/constants/colors';
import { fetchTasks, isDemoAccount, prepareUser } from '@/lib/data';
import {
  addDaysISO,
  greetingByHour,
  isDueSoon,
  todayISO,
} from '@/lib/format';
import { useCycleStatus } from '@/lib/useCycleStatus';
import { useTheme } from '@/lib/theme';
import type { Profile, Task } from '@/lib/types';

// Dialog seed gagal hanya ditampilkan sekali per akun per sesi app:
// fokus bolak-balik ke Dashboard tidak memunculkannya berulang.
const seedDialogShownFor = new Set<string>();

export default function DashboardScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const cycle = useCycleStatus();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const generation = useRef(0);

  // Mengembalikan pesan error (untuk useCycleStatus: muat ulang
  // gagal sesudah update berhasil tidak boleh me-rollback).
  const load = useCallback(async (): Promise<string | null> => {
    const gen = ++generation.current;
    setRetrying(true);
    try {
      const prepared = await prepareUser();
      const result = await fetchTasks();
      if (gen !== generation.current) return null;
      // Muat ulang gagal tidak menghapus data yang sudah tampil:
      // daftar lama dipertahankan, errornya ditampilkan sebagai
      // banner. Daftar kosong palsu hanya kalau memang belum
      // pernah ada data.
      setProfile((prev) => prepared.profile ?? prev);
      setTasks((prev) =>
        result.error && prev.length > 0 ? prev : result.data
      );
      const error = result.error ?? prepared.error;
      setLoadError(error);
      if (
        prepared.error &&
        result.data.length === 0 &&
        isDemoAccount(prepared.profile?.email) &&
        prepared.profile &&
        !seedDialogShownFor.has(prepared.profile.id)
      ) {
        seedDialogShownFor.add(prepared.profile.id);
        const retry = await confirmAction({
          title: 'Data demo belum terisi',
          message: `Seed data demo gagal: ${prepared.error}`,
          confirmText: 'Coba lagi',
          cancelText: 'Nanti saja',
        });
        if (retry) load();
      }
      return error;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Please try again.';
      if (gen === generation.current) setLoadError(message);
      return message;
    } finally {
      if (gen === generation.current) {
        setLoading(false);
        setRetrying(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        generation.current++;
      };
    }, [load])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const cycleStatus = (task: Task) =>
    cycle(
      task,
      (updated) =>
        setTasks((prev) =>
          prev.map((t) => (t.id === updated.id ? updated : t))
        ),
      load
    );

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: colors.bg }]}>
        <LoadingUi text="Climbing to your dashboard..." />
      </View>
    );
  }

  const today = todayISO();
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'Done').length;
  const pending = total - done;
  const dueSoon = tasks.filter((t) =>
    isDueSoon(t.due_date, t.status, today)
  ).length;
  const progress = total === 0 ? 0 : done / total;
  const percent = Math.round(progress * 100);

  const nearDeadline = tasks
    .filter((t) => t.status !== 'Done')
    .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];
  const urgent =
    nearDeadline && nearDeadline.due_date <= addDaysISO(today, 1);
  const todaysTasks = tasks.filter((t) => t.due_date === today);
  const firstName = profile?.name?.split(' ')[0] ?? 'Climber';

  const stats = [
    { label: 'Total', value: total, color: colors.muted },
    { label: 'Pending', value: pending, color: palette.gold },
    { label: 'Done', value: done, color: palette.teal },
    { label: 'Due Soon', value: dueSoon, color: '#FB7185' },
  ];

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.teal} />
        }
      >
        {/* Hero: gunung malam + jalur pendakian ke puncak */}
        <ImageBackground
          source={require('@/assets/images/bg-night-mountains.jpg')}
          style={styles.hero}
          imageStyle={styles.heroImage}
        >
          <View style={styles.heroOverlay}>
            <SafeAreaView edges={['top']}>
              <View style={styles.heroHeader}>
                <View style={{ flex: 1, minWidth: 0, paddingRight: 12 }}>
                  <Text style={styles.wordmark}>Aruna</Text>
                  <Text style={styles.tagline}>small steps, every day</Text>
                </View>
                <TouchableOpacity
                  onPress={() => router.navigate('/(tabs)/profile')}
                  activeOpacity={0.85}
                >
                  {profile?.avatar_url ? (
                    <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarFallback]}>
                      <Text style={styles.avatarInitial}>
                        {firstName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>
              <Text style={styles.greeting} numberOfLines={2}>
                {greetingByHour()}, {firstName}
              </Text>
            </SafeAreaView>

            <MountainTrail progress={progress} />

            <View style={styles.progressRow}>
              <Text style={styles.percent}>
                {loadError && tasks.length === 0 ? '—' : `${percent}%`}
              </Text>
              <Text style={styles.progressText} numberOfLines={3}>
                {loadError && tasks.length === 0 ? (
                  <Text style={styles.progressStrong}>
                    Progress could not be loaded
                  </Text>
                ) : total === 0 ? (
                  <Text style={styles.progressStrong}>
                    Your summit starts with one small step
                  </Text>
                ) : (
                  <>
                    <Text style={styles.progressStrong}>
                      {done} of {total} tasks done
                    </Text>
                    {'  •  On Track to Summit'}
                  </>
                )}
              </Text>
            </View>
          </View>
        </ImageBackground>

        {loadError ? (
          <View style={styles.errorWrap}>
            <ErrorState
              message={loadError}
              onRetry={load}
              retrying={retrying}
              compact={tasks.length > 0}
            />
          </View>
        ) : null}

        {/* Error tanpa data: statistik 0 + "No tasks today" adalah
            kosong palsu, jadi seksi data tidak ditampilkan sama
            sekali sampai muat berhasil. */}
        {loadError && tasks.length === 0 ? null : (
          <>
        {/* Statistik */}
        <View style={styles.statsRow}>
          {stats.map((stat) => (
            <View
              key={stat.label}
              style={[
                styles.statChip,
                { backgroundColor: colors.cardSoft, borderColor: colors.border },
              ]}
            >
              <View style={[styles.statDot, { backgroundColor: stat.color }]} />
              <Text style={[styles.statText, { color: colors.text }]}>
                {stat.value} {stat.label}
              </Text>
            </View>
          ))}
        </View>

        {/* Deadline terdekat */}
        {nearDeadline ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Near Deadline
              </Text>
              {urgent ? (
                <View style={styles.urgentBadge}>
                  <Text style={styles.urgentText}>Urgent</Text>
                </View>
              ) : null}
            </View>
            <View style={styles.cardGutter}>
              <TaskCard
                task={nearDeadline}
                showDate
                onPress={() => router.push(`/task/${nearDeadline.id}`)}
                onCycleStatus={() => cycleStatus(nearDeadline)}
              />
            </View>
          </View>
        ) : null}

        {/* Tugas hari ini */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Today's Tasks
            </Text>
            <TouchableOpacity onPress={() => router.navigate('/(tabs)/tasks')}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          {todaysTasks.length === 0 ? (
            <View
              style={[
                styles.empty,
                { backgroundColor: colors.cardSoft, borderColor: colors.border },
              ]}
            >
              <Ionicons name="moon-outline" size={26} color={palette.gold} />
              <Text style={[styles.emptyText, { color: colors.muted }]}>
                No tasks today. Enjoy the calm night, or add a new step.
              </Text>
            </View>
          ) : (
            <View style={styles.taskList}>
              {todaysTasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  onPress={() => router.push(`/task/${task.id}`)}
                  onCycleStatus={() => cycleStatus(task)}
                />
              ))}
            </View>
          )}
        </View>
          </>
        )}
      </ScrollView>

      {/* Tombol tambah tugas */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/task-form')}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={30} color="#042F2E" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 196 },
  errorWrap: { marginTop: 18 },
  hero: { borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  heroImage: { borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  heroOverlay: {
    backgroundColor: 'rgba(7,13,28,0.16)',
    paddingHorizontal: 22,
    paddingBottom: 20,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 10,
  },
  wordmark: {
    fontFamily: 'ADLaMDisplay_400Regular',
    fontSize: 44,
    fontWeight: '700',
    color: palette.goldSoft,
  },
  tagline: { fontSize: 12.5, lineHeight: 16, color: palette.cream, marginTop: -4 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: palette.gold,
  },
  avatarFallback: {
    backgroundColor: '#164E63',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { fontSize: 22, fontWeight: '800', color: palette.cream },
  greeting: { marginTop: 14, fontSize: 17, lineHeight: 22, color: '#E2E8F0', paddingRight: 12 },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  percent: { fontFamily: 'ADLaMDisplay_400Regular',  fontSize: 42, fontWeight: '800', color: palette.goldSoft, flexShrink: 0 },
  progressText: {
    flex: 1,
    minWidth: 0,
    flexShrink: 1,
    textAlign: 'right',
    fontSize: 12.5,
    lineHeight: 17,
    paddingLeft: 14,
    paddingRight: 10,
    color: '#CBD5E1',
    paddingBottom: 8,
  },
  progressStrong: { color: palette.mint, fontWeight: '700' },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 20,
    marginTop: 18,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  statDot: { width: 9, height: 9, borderRadius: 5 },
  statText: { fontSize: 13.5, fontWeight: '600' },
  section: { paddingHorizontal: 20, marginTop: 26 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  sectionTitle: { fontFamily: 'ADLaMDisplay_400Regular',  fontSize: 20, fontWeight: '800' },
  urgentBadge: {
    backgroundColor: '#FDA4AF',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 3,
  },
  urgentText: { fontSize: 11.5, fontWeight: '800', color: '#881337' },
  seeAll: { marginLeft: 'auto', color: palette.teal, fontWeight: '700', fontSize: 14 },
  taskList: { gap: 12, paddingRight: 68 },
  cardGutter: { paddingRight: 68 },
  empty: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 22,
    // Kartu berhenti sebelum kolom FAB (kanan 18 + lebar 56),
    // jadi di viewport pendek FAB tidak duduk di sudut kartu.
    marginRight: 76,
    gap: 10,
  },
  emptyText: { fontSize: 14, textAlign: 'left', lineHeight: 20 },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 96,
    zIndex: 10,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: palette.teal,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: palette.teal,
    shadowOpacity: 0.55,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
