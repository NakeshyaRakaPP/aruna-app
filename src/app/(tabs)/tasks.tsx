import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ErrorState,
  FONT,
  FigmaBack,
  FigmaBackground,
  FigmaChip,
  FigmaTaskRow,
  FigmaTitle,
  priorityChip,
  statusChip,
  useFigmaScale,
} from '@/components';
import { fetchTasks } from '@/lib/data';
import { useTheme } from '@/lib/theme';
import { useCycleStatus } from '@/lib/useCycleStatus';
import { groupTasksByDate } from '@/lib/taskGroups';
import type { Priority, Task, TaskStatus } from '@/lib/types';

// My Tasks persis frame Figma: panel gelap berilustrasi bulan,
// kotak Search + tombol +, chip filter, grup per tanggal
export default function TaskListScreen() {
  const router = useRouter();
  const { dark } = useTheme();
  const cycle = useCycleStatus();
  const { x, y } = useFigmaScale();
  const ink = dark ? '#FFFFFF' : '#14213D';
  const sub = dark ? '#AEB1B8' : '#4A5A73';
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const generation = useRef(0);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | Priority>('All');
  const [sortAsc, setSortAsc] = useState(true);

  const load = useCallback(async (): Promise<string | null> => {
    const gen = ++generation.current;
    setRetrying(true);
    try {
      const result = await fetchTasks();
      if (gen !== generation.current) return null;
      // Muat ulang gagal: daftar lama tetap tampil + banner error,
      // bukan dikosongkan jadi "tidak ada tugas" palsu.
      setTasks((prev) =>
        result.error && prev.length > 0 ? prev : result.data
      );
      setLoadError(result.error);
      return result.error;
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

  const groups = useMemo(() => {
    const filtered = tasks
      .filter((t) =>
        t.title.toLowerCase().includes(search.trim().toLowerCase())
      )
      .filter((t) => statusFilter === 'All' || t.status === statusFilter)
      .filter((t) => priorityFilter === 'All' || t.priority === priorityFilter);
    return groupTasksByDate(filtered, sortAsc);
  }, [tasks, search, statusFilter, priorityFilter, sortAsc]);

  const filtersActive =
    search.trim() !== '' || statusFilter !== 'All' || priorityFilter !== 'All';

  const clearAll = () => {
    setSearch('');
    setSearchOpen(false);
    setStatusFilter('All');
    setPriorityFilter('All');
  };

  return (
    <FigmaBackground image={require('@/assets/figma/bg-panel-expanded.jpg')}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : Platform.OS === 'android'
              ? 'height'
              : undefined
        }
      >
        <Image
          source={require('@/assets/figma/panel-tasklist.png')}
          style={{
            position: 'absolute',
            left: x(26),
            top: y(145),
            width: x(338),
            height: y(556),
            opacity: dark ? 1 : 0.16,
          }}
          resizeMode="stretch"
        />
        <FigmaBack onPress={() => router.navigate('/(tabs)/dashboard')} />
        <FigmaTitle text="My Tasks" />

        {/* Tombol + teal */}
        <TouchableOpacity
          onPress={() => router.push('/task-form')}
          activeOpacity={0.85}
          style={{
            position: 'absolute',
            left: x(217),
            top: y(118),
            width: x(46),
            height: x(46),
            borderTopLeftRadius: x(23),
            borderTopRightRadius: x(9),
            borderBottomLeftRadius: x(9),
            borderBottomRightRadius: x(9),
            backgroundColor: 'rgba(113,255,236,0.56)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.35)',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 6,
          }}
        >
          <View style={{ width: x(3.304), height: x(19), borderRadius: x(4), backgroundColor: '#FFFFFF', position: 'absolute' }} />
          <View style={{ width: x(19), height: x(3.304), borderRadius: x(4), backgroundColor: '#FFFFFF', position: 'absolute' }} />
        </TouchableOpacity>

        {/* Kotak Search */}
        <TouchableOpacity
          onPress={() => setSearchOpen(!searchOpen)}
          activeOpacity={0.85}
          style={{
            position: 'absolute',
            left: x(276),
            top: y(127),
            width: x(88),
            height: x(88),
            borderTopLeftRadius: x(17),
            borderTopRightRadius: x(45),
            borderBottomLeftRadius: x(17),
            borderBottomRightRadius: x(17),
            backgroundColor: dark ? 'rgba(2,2,12,0.56)' : 'rgba(255,255,255,0.88)',
            alignItems: 'center',
            zIndex: 5,
          }}
        >
          <Image
            source={require('@/assets/figma/icon-search.png')}
            style={{
              width: x(33),
              height: x(33),
              marginTop: y(23),
              tintColor: dark ? undefined : '#4A5A73',
            }}
            resizeMode="contain"
          />
          <Text
            style={{
              fontFamily: FONT.adlam,
              fontSize: x(9.538),
              color: ink,
              marginTop: y(4),
            }}
          >
            Search
          </Text>
        </TouchableOpacity>

        {/* Header sort: seluruh baris bisa di-tap, arah sort
            terlihat dari ikon terbalik + label Earliest/Latest. */}
        <TouchableOpacity
          onPress={() => setSortAsc((prev) => !prev)}
          activeOpacity={0.8}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={
            sortAsc
              ? 'Sorted by deadline, earliest first. Tap to sort latest first.'
              : 'Sorted by deadline, latest first. Tap to sort earliest first.'
          }
          style={{
            position: 'absolute',
            left: x(40),
            top: y(158),
            zIndex: 5,
            flexDirection: 'row',
            alignItems: 'center',
            gap: x(8),
            paddingVertical: y(4),
            paddingRight: x(10),
          }}
        >
          <Image
            source={require('@/assets/figma/icon-sort.png')}
            style={{
              width: x(27),
              height: x(27),
              transform: [{ scaleY: sortAsc ? 1 : -1 }],
              tintColor: dark ? undefined : '#4A5A73',
            }}
            resizeMode="contain"
          />
          <Text
            style={{
              fontFamily: FONT.adlam,
              fontSize: x(16),
              color: ink,
            }}
          >
            Filter · {sortAsc ? 'Earliest first ↑' : 'Latest first ↓'}
          </Text>
        </TouchableOpacity>

        <Text style={{ position: 'absolute', left: x(48), top: y(197), fontFamily: FONT.acme, fontSize: x(11.5), color: sub }}>Priority</Text>
        <View
          style={{
            position: 'absolute',
            left: x(100),
            top: y(195),
            flexDirection: 'row',
            gap: x(6),
            zIndex: 5,
          }}
        >
          {(['High', 'Medium', 'Low'] as Priority[]).map((item) => (
            <FigmaChip
              key={item}
              text={item}
              bg={priorityChip[item].bg}
              bg2={priorityChip[item].bg2}
              color={priorityChip[item].text}
              scale={1.35}
              active={priorityFilter === item}
              onPress={() =>
                setPriorityFilter(priorityFilter === item ? 'All' : item)
              }
            />
          ))}
        </View>
        <Text style={{ position: 'absolute', left: x(48), top: y(221), fontFamily: FONT.acme, fontSize: x(11.5), color: sub }}>Status</Text>
        <View
          style={{
            position: 'absolute',
            left: x(100),
            top: y(219),
            flexDirection: 'row',
            gap: x(6),
            zIndex: 5,
          }}
        >
          {(['In Progress', 'Todo', 'Done'] as TaskStatus[]).map((item) => (
            <FigmaChip
              key={item}
              text={item}
              bg={statusChip[item].bg}
              color={statusChip[item].text}
              scale={1.35}
              active={statusFilter === item}
              onPress={() =>
                setStatusFilter(statusFilter === item ? 'All' : item)
              }
            />
          ))}
        </View>

        <ScrollView
          style={{ flex: 1, marginTop: y(248) }}
          contentContainerStyle={{
            paddingBottom: y(130),
            alignItems: 'center',
          }}
          refreshControl={
            Platform.OS === 'web' ? undefined : (
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00FFDD" />
            )
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {searchOpen ? (
            <View
              style={{
                width: x(310),
                height: y(44),
                borderRadius: x(15.592),
                backgroundColor: dark ? 'rgba(0,0,0,0.56)' : 'rgba(255,255,255,0.9)',
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: x(16),
                marginBottom: y(14),
              }}
            >
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search tasks..."
                placeholderTextColor={dark ? 'rgba(255,255,255,0.45)' : 'rgba(20,33,61,0.45)'}
                autoFocus
                style={{
                  flex: 1,
                  fontFamily: FONT.adlam,
                  fontSize: x(13),
                  color: ink,
                  padding: 0,
                }}
              />
              <Image
                source={require('@/assets/figma/icon-search.png')}
                style={{
                  width: x(20),
                  height: x(20),
                  tintColor: dark ? undefined : '#4A5A73',
                }}
                resizeMode="contain"
              />
            </View>
          ) : null}

          {loading && tasks.length === 0 ? (
            <Text
              style={{
                fontFamily: FONT.adlam,
                fontSize: x(14),
                color: sub,
                marginTop: y(40),
              }}
            >
              Loading your tasks...
            </Text>
          ) : loadError && tasks.length === 0 ? (
            <View style={{ marginTop: y(30), width: x(338) }}>
              <ErrorState message={loadError} onRetry={load} retrying={retrying} />
            </View>
          ) : groups.length === 0 && !loadError ? (
            <View style={{ alignItems: 'center', marginTop: y(50), paddingHorizontal: x(50) }}>
              <Text style={{ fontFamily: FONT.adlam, fontSize: x(16), color: ink }}>
                {tasks.length === 0 ? 'Your climb starts here' : 'No tasks found'}
              </Text>
              <Text
                style={{
                  fontFamily: FONT.acme,
                  fontSize: x(12),
                  color: sub,
                  textAlign: 'center',
                  marginTop: y(8),
                }}
              >
                {tasks.length === 0
                  ? 'No tasks yet. Tap + to add your first small step.'
                  : 'Try another search or filter, or add a new step to your climb.'}
              </Text>
            </View>
          ) : (
            <>
              {loadError ? (
                <View style={{ width: x(338), marginBottom: y(14) }}>
                  <ErrorState
                    message={loadError}
                    onRetry={load}
                    retrying={retrying}
                    compact
                  />
                </View>
              ) : null}
              {groups.length === 0 ? (
                <View style={{ alignItems: 'center', paddingHorizontal: x(50) }}>
                  <Text
                    style={{
                      fontFamily: FONT.acme,
                      fontSize: x(12),
                      color: sub,
                      textAlign: 'center',
                    }}
                  >
                    No tasks match this filter.
                  </Text>
                </View>
              ) : null}
              {groups.map(([key, { label, tasks: groupTasks }], groupIndex) => (
              <View key={key} style={{ width: x(310), marginTop: groupIndex === 0 ? 0 : y(18) }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: y(10),
                    paddingLeft: x(15),
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.adlam,
                      fontSize: x(16),
                      color: ink,
                    }}
                  >
                    {label}
                  </Text>
                  {groupIndex === 0 && filtersActive ? (
                    <TouchableOpacity onPress={clearAll} hitSlop={8}>
                      <Text
                        style={{
                          fontFamily: FONT.acme,
                          fontSize: x(12),
                          color: dark ? '#00FFDD' : '#0F766E',
                        }}
                      >
                        See all
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
                <View style={{ gap: y(6) }}>
                  {groupTasks.map((task) => (
                    <FigmaTaskRow
                      key={task.id}
                      task={task}
                      onPress={() => router.push(`/task/${task.id}`)}
                      onCycleStatus={() => cycleStatus(task)}
                    />
                  ))}
                </View>
              </View>
              ))}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </FigmaBackground>
  );
}
