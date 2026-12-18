import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { confirmAction, showInfo } from '@/components/ConfirmDialog';
import React, { useCallback, useRef, useState } from 'react';
import {
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  ErrorState,
  FONT,
  FigmaBack,
  FigmaBackground,
  FigmaNavbar,
  FigmaTitle,
  priorityChip,
  useFigmaScale,
} from '@/components';
import { completedAtFor, updateTaskStatus } from '@/lib/data';
import {
  releaseTaskCycle,
  tryAcquireTaskCycle,
} from '@/lib/useCycleStatus';
import { goBackOr } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';
import { formatShortDate, isOverdue, parseISODate, todayISO } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Task, TaskStatus } from '@/lib/types';

const STATUSES: TaskStatus[] = ['Todo', 'In Progress', 'Done'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Task Detail persis frame Figma: panel, chip kategori + prioritas,
// tab Deadline/Category/Priority, slider status, Edit + Delete
export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { dark } = useTheme();
  const { x, y, sy, height } = useFigmaScale();
  const ink = dark ? '#FFFFFF' : '#14213D';
  const sub = dark ? '#AEB1B8' : '#4A5A73';
  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const generation = useRef(0);
  const deleteBusy = useRef(false);
  // Tinggi judul terukur (px): judul 2 baris menggeser deskripsi
  // ke bawah, bukan menimpanya. Judul 1 baris = posisi Figma asli.
  const [titleHeight, setTitleHeight] = useState(0);
  const [descriptionHeight, setDescriptionHeight] = useState(0);

  const load = useCallback(async () => {
    const gen = ++generation.current;
    setRetrying(true);
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*, categories(name, color)')
        .eq('id', id)
        .maybeSingle();
      if (gen !== generation.current) return;
      if (error) {
        // Tugas yang sudah tampil dipertahankan; error jadi banner
        // di atas detail, bukan mengganti seluruh layar.
        setLoadError(error.message);
        return;
      }
      setLoadError(null);
      setTask((data as Task) ?? null);
    } catch (e) {
      if (gen === generation.current) {
        setLoadError(e instanceof Error ? e.message : 'Please try again.');
      }
    } finally {
      if (gen === generation.current) {
        setLoading(false);
        setRetrying(false);
      }
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        generation.current++;
      };
    }, [load])
  );

  if ((loading && !task) || (loadError && !task) || !task) {
    return (
      <FigmaBackground image={require('@/assets/figma/bg-panel-expanded.jpg')}>
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: x(35),
            gap: y(16),
          }}
        >
          {loading ? (
            <Text style={{ fontFamily: FONT.adlam, fontSize: x(16), color: ink }}>
              Loading task...
            </Text>
          ) : loadError ? (
            <ErrorState message={loadError} onRetry={load} retrying={retrying} />
          ) : (
            <View
              style={{
                width: '100%',
                maxWidth: 340,
                borderRadius: x(24),
                backgroundColor: dark
                  ? 'rgba(16,24,39,0.92)'
                  : 'rgba(255,255,255,0.94)',
                paddingHorizontal: x(24),
                paddingVertical: y(26),
                alignItems: 'center',
                gap: y(10),
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.adlam,
                  fontSize: x(19),
                  color: ink,
                  textAlign: 'center',
                }}
              >
                Task not found
              </Text>
              <Text
                style={{
                  fontFamily: FONT.acme,
                  fontSize: x(13),
                  lineHeight: y(18),
                  color: sub,
                  textAlign: 'center',
                }}
              >
                This task may have been deleted. Head back to your task
                list to keep climbing.
              </Text>
              <TouchableOpacity
                onPress={() => goBackOr(router, '/(tabs)/tasks')}
                activeOpacity={0.85}
                style={{
                  marginTop: y(6),
                  borderRadius: x(999),
                  backgroundColor: 'rgba(113,255,236,0.84)',
                  paddingHorizontal: x(24),
                  paddingVertical: y(11),
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.adlam,
                    fontSize: x(14),
                    color: '#1B2A4A',
                  }}
                >
                  Back to Tasks
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </FigmaBackground>
    );
  }

  const priority = priorityChip[task.priority];
  const overdue = isOverdue(task.due_date, task.status);
  const due = parseISODate(task.due_date);
  const deadlineText =
    task.due_date === todayISO()
      ? `Today, ${due.getDate()} ${MONTHS[due.getMonth()]} ${due.getFullYear()}`
      : `${due.getDate()} ${MONTHS[due.getMonth()]} ${due.getFullYear()}`;
  const statusIndex = STATUSES.indexOf(task.status);
  const fillWidth = [24, 99, 191][statusIndex];
  const knobLeft = [55, 138, 221][statusIndex];
  // Judul panjang (2 baris) menggeser deskripsi turun sejauh
  // kelebihan tingginya; deskripsi lalu dibatasi 2 baris supaya
  // tidak menimpa tab Deadline di bawahnya. Judul/deskripsi
  // penuh tetap terbaca lewat accessibilityLabel.
  const descriptionTop = Math.max(y(267), y(228) + titleHeight + y(8));
  // Judul/deskripsi panjang tampil penuh (wrap, tanpa ellipsis);
  // semua seksi di bawahnya bergeser turun sejauh kelebihannya
  // dan area scroll/panel ikut memanjang.
  const textBottom = task.description
    ? descriptionTop + descriptionHeight
    : y(228) + titleHeight;
  const shift = Math.max(0, (textBottom + y(18) - y(343)) / Math.max(sy, 0.01));

  const changeStatus = async (status: TaskStatus) => {
    // Tap status yang sama (termasuk Done) bukan transisi: tidak ada
    // yang ditulis, completed_at asli tetap utuh.
    if (status === task.status || !tryAcquireTaskCycle(task.id)) return;
    const previous = task;
    try {
      setTask({
        ...task,
        status,
        completed_at: completedAtFor(task.status, task.completed_at, status),
      });
      const error = await updateTaskStatus(task, status);
      if (error) {
        setTask(previous);
        showInfo('Could not update status', error.message);
        return;
      }
      // Update berhasil: muat ulang gagal tidak me-rollback
      // tampilan; load() menampilkan banner error di atas detail.
      // Ditunggu sebelum kunci sibuk dilepas, supaya tap status
      // berikutnya tidak balapan dengan muat ulang ini (hasil
      // muat ulang lama bisa menimpa status yang lebih baru).
      await load();
    } catch (e) {
      setTask(previous);
      showInfo(
        'Could not update status',
        e instanceof Error ? e.message : 'Please try again.'
      );
    } finally {
      releaseTaskCycle(task.id);
    }
  };

  const confirmDelete = async () => {
    if (deleteBusy.current) return;
    deleteBusy.current = true;
    try {
    const ok = await confirmAction({
      title: 'Delete task',
      message: `Delete "${task.title}"? This cannot be undone.`,
      confirmText: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      const { data, error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', task.id)
        .select('id');
      if (error) showInfo('Delete failed', error.message);
      else if (!data || data.length === 0)
        showInfo('Delete failed', 'This task no longer exists.');
      else goBackOr(router, '/(tabs)/tasks');
    } catch (e) {
      showInfo(
        'Delete failed',
        e instanceof Error ? e.message : 'Please try again.'
      );
    }
    } finally {
      deleteBusy.current = false;
    }
  };

  const infoTab = (
    top: number,
    label: string,
    value: string,
    icon: number,
    tab: React.ReactNode,
    labelColor: string,
    valueColor = ink
  ) => (
    <View key={label}>
      <View style={{ position: 'absolute', left: x(20), top: y(top) }}>{tab}</View>
      <Image
        source={icon}
        style={{
          position: 'absolute',
          left: x(37),
          top: y(top + 9),
          width: x(22),
          height: x(22),
        }}
        resizeMode="contain"
      />
      <Text
        style={{
          position: 'absolute',
          left: x(70),
          top: y(top + 10),
          fontFamily: FONT.adlam,
          fontSize: x(16.17),
          color: labelColor,
        }}
      >
        {label}
      </Text>
      <Text
        style={{
          position: 'absolute',
          left: x(184),
          top: y(top + 11),
          fontFamily: FONT.adlam,
          fontSize: x(14),
          color: valueColor,
        }}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );

  const solidTab = (bg: string) => (
    <View
      style={{
        width: x(146),
        height: y(39.867),
        backgroundColor: bg,
        borderTopRightRadius: x(10),
        borderBottomLeftRadius: x(10),
        borderBottomRightRadius: x(10),
      }}
    />
  );

  return (
    <FigmaBackground image={require('@/assets/figma/bg-panel-expanded.jpg')}>
      <ScrollView
        contentContainerStyle={{ height: Math.max(height, y(844 + shift)) }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flex: 1 }}>
          <Image
            source={require('@/assets/figma/panel-detail.png')}
            style={{
              position: 'absolute',
              left: x(26),
              top: y(119),
              width: x(338),
              height: y(587 + shift),
              opacity: dark ? 1 : 0.16,
            }}
            resizeMode="stretch"
          />
          <FigmaBack onPress={() => goBackOr(router, '/(tabs)/tasks')} left={34} top={108} />
          <FigmaTitle text="Task Detail" top={67} />

          {loadError ? (
            // Banner ramping di celah antara tombol Delete dan
            // navbar: detail tetap terlihat, retry tetap terjangkau.
            <TouchableOpacity
              onPress={load}
              disabled={retrying}
              activeOpacity={0.85}
              style={{
                position: 'absolute',
                left: x(55),
                right: x(55),
                top: y(726 + shift),
                height: y(28),
                borderRadius: x(999),
                backgroundColor: dark
                  ? 'rgba(16,24,39,0.92)'
                  : 'rgba(255,255,255,0.94)',
                borderWidth: 1,
                borderColor: 'rgba(247,133,133,0.6)',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 6,
                opacity: retrying ? 0.6 : 1,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: FONT.acme,
                  fontSize: x(11.5),
                  color: ink,
                  paddingHorizontal: x(12),
                }}
              >
                {retrying
                  ? 'Retrying...'
                  : 'Could not refresh this task · Tap to retry'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {/* Chip kategori + prioritas */}
          <View
            style={{
              position: 'absolute',
              left: x(55),
              top: y(186),
              height: y(27),
              borderRadius: x(13.757),
              backgroundColor: '#FFFFFF',
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: x(12),
              gap: x(7),
            }}
          >
            <View
              style={{
                width: x(7),
                height: x(7),
                borderRadius: x(4),
                backgroundColor: task.categories?.color ?? '#53E1B1',
              }}
            />
            <Text style={{ fontFamily: FONT.acme, fontSize: x(13.757), color: '#1B2A4A' }}>
              {task.categories?.name ?? 'No category'}
            </Text>
          </View>
          <View
            style={{
              position: 'absolute',
              left: x(144),
              top: y(186),
              width: x(120),
              height: y(27),
              borderRadius: x(13.757),
              overflow: 'hidden',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: x(6),
            }}
          >
            <Svg style={{ position: 'absolute', left: 0, top: 0 }} width={x(120)} height={y(27)}>
              <Defs>
                <LinearGradient id="prioGrad" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={priority.bg} />
                  <Stop offset="1" stopColor={priority.bg2 ?? priority.bg} />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={x(120)} height={y(27)} fill="url(#prioGrad)" />
            </Svg>
            <Image
              source={require('@/assets/figma/icon-flag.png')}
              style={{ width: x(17), height: x(17) }}
              resizeMode="contain"
            />
            <Text style={{ fontFamily: FONT.acme, fontSize: x(13.757), color: '#FFFFFF' }}>
              {task.priority} Priority
            </Text>
          </View>

          <Text
            style={{
              position: 'absolute',
              left: x(55),
              top: y(228),
              right: x(40),
              fontFamily: FONT.adlam,
              fontSize: x(19.174),
              lineHeight: x(24),
              color: ink,
            }}
            accessibilityLabel={task.title}
            onLayout={(event) => {
              const measured = event.nativeEvent.layout.height;
              setTitleHeight((prev) =>
                Math.abs(prev - measured) > 0.5 ? measured : prev
              );
            }}
          >
            {task.title}
          </Text>
          {task.description ? (
            <Text
              style={{
                position: 'absolute',
                left: x(55),
                top: descriptionTop,
                width: x(286),
                fontFamily: FONT.acme,
                fontSize: x(14.28),
                lineHeight: y(19),
                color: sub,
              }}
              accessibilityLabel={task.description}
              onLayout={(event) => {
                const measured = event.nativeEvent.layout.height;
                setDescriptionHeight((prev) =>
                  Math.abs(prev - measured) > 0.5 ? measured : prev
                );
              }}
            >
              {task.description}
            </Text>
          ) : null}

          {infoTab(
            343.13 + shift,
            'Deadline',
            deadlineText,
            require('@/assets/figma/icon-stopwatch.png'),
            solidTab('#9CBEF4'),
            '#1B2A4A',
            overdue ? '#F78585' : ink
          )}
          {infoTab(
            393.13 + shift,
            'Category',
            task.categories?.name ?? 'No category',
            require('@/assets/figma/icon-diversity.png'),
            <Image
              source={require('@/assets/figma/detail-cat-tab.png')}
              style={{ width: x(146), height: y(45.5), marginTop: y(-5.6) }}
              resizeMode="stretch"
            />,
            '#FFFFFF'
          )}
          {infoTab(
            443.13 + shift,
            'Priority',
            task.priority,
            require('@/assets/figma/icon-flag.png'),
            <View
              style={{
                width: x(146),
                height: y(39.867),
                borderTopRightRadius: x(10),
                borderBottomLeftRadius: x(10),
                borderBottomRightRadius: x(10),
                overflow: 'hidden',
              }}
            >
              <Svg width={x(146)} height={y(39.867)}>
                <Defs>
                  <LinearGradient id="prioTab" x1="0" y1="0" x2="1" y2="0">
                    <Stop offset="0" stopColor={priority.bg} />
                    <Stop offset="1" stopColor={priority.bg2 ?? priority.bg} />
                  </LinearGradient>
                </Defs>
                <Rect x={0} y={0} width={x(146)} height={y(39.867)} fill="url(#prioTab)" />
              </Svg>
            </View>,
            '#FFFFFF'
          )}

          {/* Slider status */}
          <Text
            style={{
              position: 'absolute',
              left: x(55),
              top: y(500 + shift),
              fontFamily: FONT.adlam,
              fontSize: x(16),
              color: ink,
            }}
          >
            Status
          </Text>
          <View
            style={{
              position: 'absolute',
              left: x(55),
              top: y(535 + shift),
              width: x(191),
              height: y(17),
              borderRadius: x(20),
              backgroundColor: 'rgba(0,0,0,0.2)',
              overflow: 'hidden',
            }}
          >
            <Svg width={x(fillWidth)} height={y(17)}>
              <Defs>
                <LinearGradient id="statusGrad" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#881EEA" />
                  <Stop offset="1" stopColor="#FFCD29" />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={x(fillWidth)} height={y(17)} rx={x(8.5)} fill="url(#statusGrad)" />
            </Svg>
          </View>
          <View
            style={{
              position: 'absolute',
              left: x(64),
              top: y(540 + shift),
              width: x(7),
              height: x(7),
              borderRadius: x(4),
              backgroundColor: '#FFFFFF',
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: x(230),
              top: y(540 + shift),
              width: x(7),
              height: x(7),
              borderRadius: x(4),
              backgroundColor: '#FFFFFF',
            }}
          />
          <Image
            source={require('@/assets/figma/moon-fill-gold.png')}
            style={{
              position: 'absolute',
              left: x(knobLeft),
              top: y(531 + shift),
              width: x(25),
              height: x(25),
            }}
            resizeMode="contain"
          />
          {STATUSES.map((status, i) => (
            <TouchableOpacity
              key={status}
              onPress={() => changeStatus(status)}
              activeOpacity={0.8}
              style={{
                position: 'absolute',
                left: x([44, 112, 209][i]),
                top: y(524 + shift),
                width: x(84),
                height: y(64),
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  position: 'absolute',
                  top: y(39),
                  fontFamily: FONT.acme,
                  fontSize: x(12),
                  color:
                  task.status === status
                    ? dark
                      ? '#FFE590'
                      : '#B45309'
                    : sub,
                }}
              >
                {status}
              </Text>
            </TouchableOpacity>
          ))}

          <Text
            style={{
              position: 'absolute',
              left: x(115),
              top: y(613 + shift),
              fontFamily: FONT.adlam,
              fontSize: x(11.574),
              color: sub,
            }}
          >
            Created on
          </Text>
          <Text
            style={{
              position: 'absolute',
              left: x(183.72),
              top: y(613 + shift),
              fontFamily: FONT.adlam,
              fontSize: x(11.574),
              color: sub,
            }}
          >
            {formatShortDate(task.created_at).replace(',', '')}
          </Text>

          {/* Edit Task */}
          <TouchableOpacity
            onPress={() => router.push(`/task-form?id=${task.id}`)}
            activeOpacity={0.85}
            style={{
              position: 'absolute',
              left: x(283),
              top: y(560 + shift),
              width: x(81),
              height: x(81),
              borderRadius: x(17),
              backgroundColor: 'rgba(0,54,154,0.56)',
              alignItems: 'center',
            }}
          >
            <Image
              source={require('@/assets/figma/icon-pencil.png')}
              style={{ width: x(33), height: x(32), marginTop: y(17) }}
              resizeMode="contain"
            />
            <Text
              style={{
                fontFamily: FONT.adlam,
                fontSize: x(9.538),
                color: '#FFFFFF',
                marginTop: y(5),
              }}
            >
              Edit Task
            </Text>
          </TouchableOpacity>

          {/* Delete Task */}
          <TouchableOpacity
            onPress={confirmDelete}
            activeOpacity={0.85}
            style={{
              position: 'absolute',
              left: x(123),
              top: y(655 + shift),
              width: x(241),
              height: y(67),
              borderTopLeftRadius: x(17),
              borderTopRightRadius: x(17),
              borderBottomLeftRadius: x(17),
              borderBottomRightRadius: x(56),
              overflow: 'hidden',
              flexDirection: 'row',
              alignItems: 'center',
              paddingLeft: x(48),
              gap: x(12),
            }}
          >
            <Svg style={{ position: 'absolute', left: 0, top: 0 }} width={x(241)} height={y(67)}>
              <Defs>
                <LinearGradient id="delGrad" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="rgba(255,36,36,0.84)" />
                  <Stop offset="1" stopColor="rgba(255,105,59,0.71)" />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width={x(241)} height={y(67)} fill="url(#delGrad)" />
            </Svg>
            <Image
              source={require('@/assets/figma/icon-trash.png')}
              style={{ width: x(23.796), height: x(23.796) }}
              resizeMode="contain"
            />
            <Text style={{ fontFamily: FONT.adlam, fontSize: x(19.209), color: '#FFFFFF' }}>
              Delete Task
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
      <FigmaNavbar
        active="tasks"
        onPress={(name) => router.navigate(`/(tabs)/${name}` as never)}
      />
    </FigmaBackground>
  );
}
