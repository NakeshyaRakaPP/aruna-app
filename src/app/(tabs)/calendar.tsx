import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ErrorState,
  FONT,
  FigmaBack,
  FigmaBackground,
  FigmaTaskRow,
  findSummitDay,
  priorityChip,
  useFigmaScale,
} from '@/components';
import {
  clampSelectedToMonth,
  defaultSelectedDate,
  viewedMonthForSelected,
} from '@/lib/calendarLogic';
import { fetchTasks } from '@/lib/data';
import { useTheme } from '@/lib/theme';
import { useCycleStatus } from '@/lib/useCycleStatus';
import {
  MONTH_FULL,
  addDaysISO,
  formatDayLabel,
  parseISODate,
  todayISO,
} from '@/lib/format';
import type { Task } from '@/lib/types';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const CENTERS = [30, 81.5, 134.5, 188, 241.5, 294.5, 347.5];

// Calendar mingguan dan bulanan persis frame Figma: strip tanggal di
// atas panel danau, lingkaran emas Summit Day, titik prioritas, daftar
// tugas hari itu. Background kedua mode sama (bg-calendar-expanded,
// fixed, cover, tidak di-stretch). Mode bulan dibuka dengan tap nama
// bulan di mode minggu.
export default function CalendarScreen() {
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
  const [mode, setMode] = useState<'week' | 'month'>('week');
  // Default: hari ini terpilih, bulan tampilan = bulan hari ini.
  const [selected, setSelected] = useState(() => defaultSelectedDate());
  const [monthDate, setMonthDate] = useState(() =>
    viewedMonthForSelected(defaultSelectedDate())
  );

  const load = useCallback(async (): Promise<string | null> => {
    const gen = ++generation.current;
    setRetrying(true);
    try {
      const result = await fetchTasks();
      if (gen !== generation.current) return null;
      // Muat ulang gagal: tugas lama tetap tampil + banner error.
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

  const summitDay = useMemo(
    () => findSummitDay(tasks, monthDate),
    [tasks, monthDate]
  );
  const selectedTasks = tasks.filter((t) => t.due_date === selected);

  const weekDays = useMemo(() => {
    const date = parseISODate(selected);
    const sunday = addDaysISO(selected, -date.getDay());
    return Array.from({ length: 7 }, (_, i) => addDaysISO(sunday, i));
  }, [selected]);

  const monthCells = useMemo(() => {
    const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
    const start = addDaysISO(
      `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-01`,
      -first.getDay()
    );
    const daysInMonth = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth() + 1,
      0
    ).getDate();
    const rows = Math.ceil((first.getDay() + daysInMonth) / 7);
    return Array.from({ length: rows * 7 }, (_, i) => addDaysISO(start, i));
  }, [monthDate]);

  const moveMonth = (delta: number) => {
    const next = new Date(
      monthDate.getFullYear(),
      monthDate.getMonth() + delta,
      1
    );
    setMonthDate(next);
    // Tanggal terpilih ikut ke bulan tujuan supaya grid, strip
    // minggu, daftar tugas, dan Summit Day bulan itu koheren.
    setSelected((prev) => clampSelectedToMonth(prev, next));
  };

  const monthRows = monthCells.length / 7;
  const monthRowH = monthRows > 5 ? 42 : 50;
  const monthCircle = monthRows > 5 ? 36 : 42;

  const selectDate = (iso: string) => {
    setSelected(iso);
    setMonthDate(viewedMonthForSelected(iso));
  };

  const moveWeek = (delta: number) => selectDate(addDaysISO(selected, delta * 7));

  return (
    <FigmaBackground image={require('@/assets/figma/bg-calendar-expanded.jpg')}>
      <View style={{ flex: 1 }}>
        {mode === 'week' ? (
        <Image
          source={require('@/assets/figma/calendar-union.png')}
          style={{
            position: 'absolute',
            left: x(10),
            top: y(108),
            width: x(370),
            height: y(736),
            opacity: dark ? 1 : 0.16,
          }}
          resizeMode="stretch"
        />
        ) : null}
        <FigmaBack onPress={() => (mode === 'month' ? setMode('week') : moveWeek(-1))} />

        {/* Nama bulan: tap untuk ganti mode minggu/bulan */}
        {mode === 'week' ? (
        <TouchableOpacity
          onPress={() => {
            setMonthDate(viewedMonthForSelected(selected));
            setMode('month');
          }}
          activeOpacity={0.8}
          style={{
            position: 'absolute',
            top: y(56),
            left: x(95),
            right: x(95),
            alignItems: 'center',
            zIndex: 5,
          }}
        >
          <Text
            style={{
              fontFamily: FONT.adlam,
              fontSize: x(27.194),
              color: ink,
            }}
          >
            {MONTH_FULL[monthDate.getMonth()]}
          </Text>
        </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          onPress={() => router.navigate('/(tabs)/tasks')}
          activeOpacity={0.8}
          hitSlop={8}
          style={{ position: 'absolute', left: x(330), top: y(57), zIndex: 5 }}
        >
          <Image
            source={require('@/assets/figma/icon-search.png')}
            style={{
              width: x(33),
              height: x(33),
              tintColor: dark ? undefined : '#4A5A73',
            }}
            resizeMode="contain"
          />
        </TouchableOpacity>

        {mode === 'month' ? (
          <>
            {/* Panel bulan persis frame: header Dec 2026 + grid tanggal */}
            <View
              style={{
                position: 'absolute',
                left: x(26),
                top: y(108),
                width: x(338),
                height: y(334),
                borderRadius: x(24),
                backgroundColor: dark ? 'rgba(20,20,32,0.72)' : 'rgba(255,255,255,0.88)',
              }}
            >
              <TouchableOpacity
                onPress={() => moveMonth(-1)}
                hitSlop={10}
                style={{ position: 'absolute', left: x(52), top: y(18), zIndex: 2 }}
              >
                <Text style={{ fontFamily: FONT.adlam, fontSize: x(22), color: ink }}>
                  {'<'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setMode('week')}
                activeOpacity={0.8}
                style={{
                  position: 'absolute',
                  left: x(84),
                  right: x(84),
                  top: y(16),
                  alignItems: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.adlam,
                    fontSize: x(27.194),
                    color: ink,
                  }}
                >
                  {MONTH_FULL[monthDate.getMonth()].slice(0, 3)}{' '}
                  {monthDate.getFullYear()}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => moveMonth(1)}
                hitSlop={10}
                style={{ position: 'absolute', right: x(52), top: y(18), zIndex: 2 }}
              >
                <Text style={{ fontFamily: FONT.adlam, fontSize: x(22), color: ink }}>
                  {'>'}
                </Text>
              </TouchableOpacity>

              {monthCells.map((iso, i) => {
                const date = parseISODate(iso);
                const inMonth = date.getMonth() === monthDate.getMonth();
                const isSelected = iso === selected;
                const isSummit = iso === summitDay;
                const dots = tasks.filter((t) => t.due_date === iso).slice(0, 3);
                const col = i % 7;
                const rowIndex = Math.floor(i / 7);
                return (
                  <TouchableOpacity
                    key={iso}
                    onPress={() => selectDate(iso)}
                    activeOpacity={0.8}
                    style={{
                      position: 'absolute',
                      left: x(10 + col * 45.5),
                      top: y(68 + rowIndex * monthRowH),
                      width: x(45.5),
                      height: y(monthRowH),
                      alignItems: 'center',
                    }}
                  >
                    <View
                      style={{
                        width: x(monthCircle),
                        height: x(monthCircle),
                        borderRadius: x(monthCircle / 2),
                        backgroundColor: isSummit
                          ? '#FFE590'
                          : isSelected
                            ? '#1D6FD1'
                            : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: FONT.adlam,
                          fontSize: x(16),
                          color: isSummit
                            ? '#1B2A4A'
                            : isSelected
                              ? '#FFFFFF'
                              : inMonth
                                ? ink
                                : dark
                                  ? 'rgba(255,255,255,0.45)'
                                  : 'rgba(20,33,61,0.4)',
                        }}
                      >
                        {String(date.getDate()).padStart(2, '0')}
                      </Text>
                    </View>
                    <View
                      style={{
                        flexDirection: 'row',
                        gap: x(2),
                        marginTop: y(1),
                        height: y(5),
                      }}
                    >
                      {dots.map((task) => (
                        <View
                          key={task.id}
                          style={{
                            width: x(4),
                            height: x(4),
                            borderRadius: x(2),
                            backgroundColor: priorityChip[task.priority].accent,
                          }}
                        />
                      ))}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Daftar tugas tanggal terpilih */}
            <View
              style={{
                position: 'absolute',
                left: x(26),
                top: y(458),
                width: x(338),
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text style={{ fontFamily: FONT.adlam, fontSize: x(16), color: ink }}>
                Tasks · {formatDayLabel(selected)}
              </Text>
              <Text style={{ fontFamily: FONT.acme, fontSize: x(12), color: dark ? '#00FFDD' : '#0F766E' }}>
                {loading || (loadError && tasks.length === 0)
                  ? ''
                  : `${selectedTasks.length} ${selectedTasks.length === 1 ? 'Task' : 'Tasks'}`}
              </Text>
            </View>
            {/* Area daftar sampai tepat di atas strip minggu bawah
                (y 488..648 dari 654): dua kartu penuh terlihat dan
                sisanya bisa di-scroll, termasuk di viewport 700
                tempat kartu (skala lebar) lebih tinggi dari jarak
                antar-elemen (skala tinggi). Legenda Summit Day ikut
                di dalam scroll, bukan menimpa kartu terakhir. */}
            <ScrollView
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: y(488),
                height: y(160),
              }}
              contentContainerStyle={{ alignItems: 'center', paddingBottom: y(14) }}
              showsVerticalScrollIndicator={false}
            >
              {loading && tasks.length === 0 ? (
                <Text
                  style={{
                    fontFamily: FONT.adlam,
                    fontSize: x(14),
                    color: sub,
                    marginTop: y(16),
                  }}
                >
                  Loading your calendar...
                </Text>
              ) : loadError && tasks.length === 0 ? (
                <View style={{ width: x(338), marginTop: y(6) }}>
                  <ErrorState message={loadError} onRetry={load} retrying={retrying} compact />
                </View>
              ) : selectedTasks.length === 0 && !loadError ? (
                <Text
                  style={{
                    fontFamily: FONT.acme,
                    fontSize: x(13),
                    color: sub,
                    marginTop: y(16),
                  }}
                >
                  No tasks on this day. The night is yours.
                </Text>
              ) : (
                <>
                  {loadError ? (
                    <View style={{ width: x(338), marginBottom: y(10) }}>
                      <ErrorState
                        message={loadError}
                        onRetry={load}
                        retrying={retrying}
                        compact
                      />
                    </View>
                  ) : null}
                  <View style={{ gap: y(9) }}>
                    {selectedTasks.map((task) => (
                      <FigmaTaskRow
                        key={task.id}
                        task={task}
                        variant="calendar"
                        onPress={() => router.push(`/task/${task.id}`)}
                        onCycleStatus={() => cycleStatus(task)}
                      />
                    ))}
                  </View>
                </>
              )}
              {summitDay && !loading && !(loadError && tasks.length === 0) ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: x(7),
                    marginTop: y(12),
                    alignSelf: 'flex-start',
                    marginLeft: x(26),
                  }}
                >
                  <View
                    style={{
                      width: x(12),
                      height: x(12),
                      borderRadius: x(6),
                      backgroundColor: '#FFE590',
                    }}
                  />
                  <Text style={{ fontFamily: FONT.acme, fontSize: x(11), color: sub }}>
                    Summit Day — most tasks completed
                  </Text>
                </View>
              ) : null}
            </ScrollView>

            {/* Strip minggu bawah persis frame */}
            {weekDays.map((iso, i) => {
              const date = parseISODate(iso);
              const isSelected = iso === selected;
              const isSummit = iso === summitDay;
              const dots = tasks.filter((t) => t.due_date === iso).slice(0, 3);
              return (
                <TouchableOpacity
                  key={iso}
                  onPress={() => selectDate(iso)}
                  activeOpacity={0.8}
                  style={{
                    position: 'absolute',
                    left: x(CENTERS[i] - 26),
                    top: y(654),
                    width: x(52),
                    height: y(76),
                    alignItems: 'center',
                    zIndex: 4,
                  }}
                >
                  {isSelected ? (
                    <View
                      style={{
                        position: 'absolute',
                        top: 0,
                        width: x(52),
                        height: y(84),
                        borderRadius: x(20),
                        backgroundColor: dark ? 'rgba(10,14,24,0.55)' : 'rgba(255,255,255,0.85)',
                      }}
                    />
                  ) : null}
                  <Text
                    style={{
                      marginTop: y(4),
                      fontFamily: FONT.acme,
                      fontSize: x(14),
                      color: sub,
                    }}
                  >
                    {WEEKDAYS[date.getDay()]}
                  </Text>
                  <View
                    style={{
                      marginTop: y(2),
                      width: x(42),
                      height: x(42),
                      borderRadius: x(21),
                      backgroundColor: isSummit ? '#FFE590' : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: FONT.adlam,
                        fontSize: x(20),
                        color: isSummit ? '#1B2A4A' : ink,
                      }}
                    >
                      {date.getDate()}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      gap: x(2),
                      marginTop: y(2),
                      height: y(6),
                    }}
                  >
                    {dots.map((task) => (
                      <View
                        key={task.id}
                        style={{
                          width: x(4),
                          height: x(4),
                          borderRadius: x(2),
                          backgroundColor: priorityChip[task.priority].accent,
                        }}
                      />
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })}
          </>
        ) : (
          <>
            {/* Strip mingguan */}
            {weekDays.map((iso, i) => {
              const date = parseISODate(iso);
              const isSelected = iso === selected;
              const isSummit = iso === summitDay;
              const dots = tasks.filter((t) => t.due_date === iso).slice(0, 3);
              return (
                <TouchableOpacity
                  key={iso}
                  onPress={() => selectDate(iso)}
                  activeOpacity={0.8}
                  style={{
                    position: 'absolute',
                    left: x(CENTERS[i] - 26),
                    top: y(108),
                    width: x(52),
                    height: y(84),
                    alignItems: 'center',
                    zIndex: 4,
                  }}
                >
                  {isSelected ? (
                    <View
                      style={{
                        position: 'absolute',
                        top: 0,
                        width: x(52),
                        height: y(84),
                        borderRadius: x(20),
                        backgroundColor: dark ? 'rgba(10,14,24,0.55)' : 'rgba(255,255,255,0.85)',
                      }}
                    />
                  ) : null}
                  <Text
                    style={{
                      marginTop: y(9),
                      fontFamily: FONT.acme,
                      fontSize: x(14),
                      color: sub,
                    }}
                  >
                    {WEEKDAYS[date.getDay()]}
                  </Text>
                  <View
                    style={{
                      marginTop: y(2),
                      width: x(42),
                      height: x(42),
                      borderRadius: x(21),
                      backgroundColor: isSummit ? '#FFE590' : 'transparent',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: FONT.adlam,
                        fontSize: x(20),
                        color: isSummit ? '#1B2A4A' : ink,
                      }}
                    >
                      {date.getDate()}
                    </Text>
                  </View>
                  <View
                    style={{
                      flexDirection: 'row',
                      gap: x(2),
                      marginTop: y(3),
                      height: y(6),
                    }}
                  >
                    {dots.map((task) => (
                      <View
                        key={task.id}
                        style={{
                          width: x(4),
                          height: x(4),
                          borderRadius: x(2),
                          backgroundColor: priorityChip[task.priority].accent,
                        }}
                      />
                    ))}
                  </View>
                </TouchableOpacity>
              );
            })}

            <ScrollView
              style={{ flex: 1, marginTop: y(238) }}
              contentContainerStyle={{
                paddingBottom: y(130),
                alignItems: 'center',
              }}
              refreshControl={
                Platform.OS === 'web' ? undefined : (
                  <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#00FFDD" />
                )
              }
              showsVerticalScrollIndicator={false}
            >
              <View
                style={{
                  width: x(338),
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingLeft: x(15),
                  marginBottom: y(12),
                }}
              >
                <Text style={{ fontFamily: FONT.adlam, fontSize: x(16), color: ink }}>
                  Tasks · {formatDayLabel(selected)}
                </Text>
                <Text style={{ fontFamily: FONT.acme, fontSize: x(12), color: dark ? '#00FFDD' : '#0F766E' }}>
                  {loading || (loadError && tasks.length === 0)
                    ? ''
                    : `${selectedTasks.length} ${selectedTasks.length === 1 ? 'Task' : 'Tasks'}`}
                </Text>
              </View>

              {loading && tasks.length === 0 ? (
                <Text
                  style={{
                    fontFamily: FONT.adlam,
                    fontSize: x(14),
                    color: sub,
                    marginTop: y(30),
                  }}
                >
                  Loading your calendar...
                </Text>
              ) : loadError && tasks.length === 0 ? (
                <View style={{ width: x(338), marginTop: y(16) }}>
                  <ErrorState message={loadError} onRetry={load} retrying={retrying} />
                </View>
              ) : selectedTasks.length === 0 && !loadError ? (
                <Text
                  style={{
                    fontFamily: FONT.acme,
                    fontSize: x(13),
                    color: sub,
                    marginTop: y(30),
                  }}
                >
                  No tasks on this day. The night is yours.
                </Text>
              ) : (
                <>
                  {loadError ? (
                    <View style={{ width: x(338), marginBottom: y(12) }}>
                      <ErrorState
                        message={loadError}
                        onRetry={load}
                        retrying={retrying}
                        compact
                      />
                    </View>
                  ) : null}
                  <View style={{ gap: y(9) }}>
                    {selectedTasks.map((task) => (
                      <FigmaTaskRow
                        key={task.id}
                        task={task}
                        variant="calendar"
                        onPress={() => router.push(`/task/${task.id}`)}
                        onCycleStatus={() => cycleStatus(task)}
                      />
                    ))}
                  </View>
                </>
              )}

              {summitDay && weekDays.includes(summitDay) ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: x(8),
                    marginTop: y(18),
                    backgroundColor: dark ? 'rgba(10,14,24,0.55)' : 'rgba(255,255,255,0.85)',
                    borderRadius: x(999),
                    paddingHorizontal: x(14),
                    paddingVertical: y(7),
                  }}
                >
                  <View
                    style={{
                      width: x(14),
                      height: x(14),
                      borderRadius: x(7),
                      backgroundColor: '#FFE590',
                    }}
                  />
                  <Text style={{ fontFamily: FONT.acme, fontSize: x(12), color: sub }}>
                    Summit Day — most tasks completed
                  </Text>
                </View>
              ) : null}
            </ScrollView>
          </>
        )}
      </View>
    </FigmaBackground>
  );
}
