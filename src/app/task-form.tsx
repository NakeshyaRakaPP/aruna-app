import { Ionicons } from '@expo/vector-icons';
import { confirmAction, showInfo } from '@/components/ConfirmDialog';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import {
  DatePickerSheet,
  ErrorState,
  FONT,
  FigmaBack,
  FigmaBackground,
  FigmaNavbar,
  FigmaTitle,
  useFieldRise,
  useFigmaScale,
} from '@/components';
import { completedAtFor, fetchCategories } from '@/lib/data';
import { formatFullDate, isValidISODate, todayISO } from '@/lib/format';
import { goBackOr, resetToLogin } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import type { Category, Priority, Task, TaskStatus } from '@/lib/types';

const PRIORITIES: Priority[] = ['Low', 'Medium', 'High'];
const STATUSES: TaskStatus[] = ['Todo', 'In Progress', 'Done'];

// Warna pill persis Figma: tidak aktif 40% opacity, aktif penuh + border putih
const priorityPill: Record<Priority, { bg: string; bg2?: string; text: string; width: number; left: number }> = {
  Low: { bg: '#53E1B1', text: '#FFFFFF', width: 63, left: 57 },
  Medium: { bg: '#F7F3A4', text: '#FFFFFF', width: 85, left: 135 },
  High: { bg: '#F78585', bg2: '#FF5555', text: '#FFFFFF', width: 87, left: 230 },
};
const statusPill: Record<TaskStatus, { bg: string; text: string; width: number; left: number }> = {
  Todo: { bg: '#AEB1B8', text: '#FFFFFF', width: 63, left: 57 },
  'In Progress': { bg: '#F7F3A4', text: '#1B2A4A', width: 101, left: 135 },
  Done: { bg: '#53E1B1', text: '#FFFFFF', width: 70, left: 250 },
};

// Create Task persis frame Figma: kotak Save teal di lekukan panel,
// deadline di atas, field union, pill priority + status
export default function TaskFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { dark } = useTheme();
  const { x, y, windowHeight } = useFigmaScale();
  const ink = dark ? '#FFFFFF' : '#14213D';
  const sub = dark ? '#AEB1B8' : '#4A5A73';
  const { scrollRef, focusField: scrollToField, blurField, contentHeight } =
    useFieldRise();
  const isEdit = !!id;

  const [loading, setLoading] = useState(isEdit);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  // Status + completed_at asli tugas yang diedit, untuk mempertahankan
  // waktu selesai kalau statusnya tetap Done.
  const original = useRef<{ status: TaskStatus; completedAt: string | null }>({
    status: 'Todo',
    completedAt: null,
  });
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [priority, setPriority] = useState<Priority>('Medium');
  const [status, setStatus] = useState<TaskStatus>('Todo');
  const [dueDate, setDueDate] = useState(todayISO());
  const [titleError, setTitleError] = useState('');
  // Perubahan user yang belum disimpan: retry muat ulang (tugas
  // maupun kategori) tidak boleh menimpanya dengan data server.
  const editedRef = useRef(false);
  const markEdited = () => {
    editedRef.current = true;
  };
  const [dateSheetOpen, setDateSheetOpen] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);

  const categoryGeneration = useRef(0);
  const loadCategories = useCallback(async () => {
    const gen = ++categoryGeneration.current;
    setCategoriesLoading(true);
    try {
      const result = await fetchCategories();
      if (gen !== categoryGeneration.current) return;
      setCategories((prev) =>
        result.error && prev.length > 0 ? prev : result.data
      );
      setCategoriesError(result.error);
      // Buat tugas baru: kategori pertama dipilihkan sebagai awal.
      // Edit tugas tanpa kategori TIDAK dipasangi kategori diam-diam;
      // user memilih sendiri (validasi simpan mengingatkan).
      if (!id) {
        setCategoryId((prev) => prev ?? result.data[0]?.id ?? null);
      }
    } catch (e) {
      if (gen === categoryGeneration.current) {
        setCategoriesError(
          e instanceof Error ? e.message : 'Please try again.'
        );
      }
    } finally {
      if (gen === categoryGeneration.current) setCategoriesLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      loadCategories();
      return () => {
        categoryGeneration.current++;
      };
    }, [loadCategories])
  );

  // Tugas yang diedit dimuat SEKALI per id. Fokus ulang (mis. balik
  // dari layar Categories) tidak boleh menimpa perubahan yang belum
  // disimpan dengan data lama dari server.
  const loadedId = useRef<string | null>(null);
  const loadTask = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setNotFound(false);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) {
        setLoadError(error.message);
        return;
      }
      if (!data) {
        setNotFound(true);
        return;
      }
      const task = data as Task;
      original.current = {
        status: task.status,
        completedAt: task.completed_at,
      };
      // Retry sesudah user mengedit: editnya dipertahankan, hanya
      // acuan status/completed_at asli yang diperbarui.
      if (editedRef.current) return;
      setTitle(task.title);
      setDescription(task.description ?? '');
      setCategoryId(task.category_id);
      setPriority(task.priority);
      setStatus(task.status);
      setDueDate(task.due_date);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      if (!id || loadedId.current === id) return;
      loadedId.current = id;
      loadTask();
    }, [id, loadTask])
  );

  const selectedCategory = categories.find((c) => c.id === categoryId);

  const savingRef = useRef(false);
  // Kunci dipegang selama SELURUH alur simpan, termasuk dialog
  // "Create a category first": tap ganda saat dialog terbuka
  // tidak boleh menghasilkan dua router.push ke Categories.
  const handleSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      await handleSaveInner();
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const handleSaveInner = async () => {
    if (!title.trim()) {
      setTitleError('Task title is required');
      return;
    }
    setTitleError('');
    if (categoriesLoading) {
      showInfo('One moment', 'Categories are still loading. Try again shortly.');
      return;
    }
    if (categoriesError) {
      showInfo('Categories unavailable', categoriesError);
      return;
    }
    // Kategori terpilih bisa sudah terhapus di layar lain; id basi
    // tidak boleh terkirim ke server.
    if (categoryId && !categories.some((c) => c.id === categoryId)) {
      showInfo(
        'Category unavailable',
        'That category no longer exists. Please choose another category.'
      );
      return;
    }
    // Validasi brief: kategori harus tersedia. Akun baru mulai tanpa
    // kategori, jadi arahkan membuat kategori pertama dulu.
    if (!categoryId) {
      if (categories.length === 0) {
        const goCreate = await confirmAction({
          title: 'Create a category first',
          message:
            'Your climb starts empty: every task needs a category. Create your first category, then come back and save this task.',
          confirmText: 'Create category',
          cancelText: 'Not yet',
        });
        if (goCreate) router.push('/categories');
      } else {
        showInfo('Category required', 'Please choose a category first.');
      }
      return;
    }
    // Validasi brief: deadline harus tanggal kalender sungguhan
    // (2026-02-30 ditolak, bukan dinormalkan jadi 2 Mar).
    if (!isValidISODate(dueDate)) {
      showInfo('Invalid deadline', 'Please choose a valid deadline date.');
      return;
    }
    setSaving(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) {
        await showInfo(
          'Session expired',
          userError?.message ?? 'Please log in again.'
        );
        resetToLogin(router);
        return;
      }

      const payload = {
        user_id: user.id,
        category_id: categoryId,
        title: title.trim(),
        description: description.trim() || null,
        priority,
        status,
        due_date: dueDate,
        // Edit tugas Done yang tetap Done mempertahankan waktu
        // selesai aslinya; hanya transisi yang mengubahnya.
        completed_at: completedAtFor(
          original.current.status,
          original.current.completedAt,
          status
        ),
        updated_at: new Date().toISOString(),
      };

      const { data: saved, error } = isEdit
        ? await supabase.from('tasks').update(payload).eq('id', id).select('id')
        : await supabase.from('tasks').insert(payload).select('id');

      if (error) {
        showInfo('Save failed', error.message);
        return;
      }
      if (!saved || saved.length === 0) {
        showInfo(
          'Save failed',
          isEdit
            ? 'This task no longer exists.'
            : 'The task could not be created. Please try again.'
        );
        return;
      }
      goBackOr(router, '/(tabs)/tasks');
    } catch (e) {
      showInfo(
        'Save failed',
        e instanceof Error ? e.message : 'Please try again.'
      );
    }
  };

  if (loading || notFound || loadError) {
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
            <ErrorState
              message={loadError}
              retrying={loading}
              onRetry={() => {
                loadedId.current = null;
                loadTask();
              }}
            />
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

  const pill = (
    label: string,
    top: number,
    left: number,
    width: number,
    bg: string,
    bg2: string | undefined,
    textColor: string,
    active: boolean,
    onPress: () => void,
    flag?: boolean
  ) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      activeOpacity={0.85}
      style={{
        position: 'absolute',
        left: x(left),
        top: y(top),
        width: x(width),
        height: y(28),
        borderRadius: x(40),
        borderWidth: active ? 2 : 0,
        borderColor: '#FFFFFF',
        backgroundColor: bg2 ? 'transparent' : bg,
        opacity: active ? 1 : 0.4,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: x(5),
        overflow: 'hidden',
      }}
    >
      {bg2 ? (
        <Svg style={{ position: 'absolute', left: 0, top: 0 }} width={x(width)} height={y(28)}>
          <Defs>
            <LinearGradient id={`pill-${label}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={bg} />
              <Stop offset="1" stopColor={bg2} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={x(width)} height={y(28)} fill={`url(#pill-${label})`} />
        </Svg>
      ) : null}
      {flag ? (
        <Image
          source={require('@/assets/figma/icon-flag.png')}
          style={{ width: x(17), height: x(17) }}
          resizeMode="contain"
        />
      ) : null}
      <Text style={{ fontFamily: FONT.acme, fontSize: x(13.757), color: textColor }}>
        {label}
      </Text>
    </TouchableOpacity>
  );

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
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ height: contentHeight }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flex: 1 }}>
            <Image
              source={require('@/assets/figma/panel-create.png')}
              style={{
                position: 'absolute',
                left: x(24),
                top: y(136),
                width: x(338),
                height: y(592),
                opacity: dark ? 1 : 0.16,
                transform: [{ rotate: '180deg' }],
              }}
              resizeMode="stretch"
            />
            <FigmaBack onPress={() => goBackOr(router, '/(tabs)/tasks')} left={57} top={57} />
            <FigmaTitle text={isEdit ? 'Edit Task' : 'Create Task'} />

            {/* Kotak Save Task */}
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
              style={{
                position: 'absolute',
                left: x(21),
                top: y(117),
                width: x(81),
                height: x(81),
                borderTopLeftRadius: x(35),
                borderTopRightRadius: x(17),
                borderBottomLeftRadius: x(17),
                borderBottomRightRadius: x(17),
                backgroundColor: 'rgba(113,255,236,0.56)',
                alignItems: 'center',
                opacity: saving ? 0.7 : 1,
                zIndex: 5,
              }}
            >
              <Image
                source={require('@/assets/figma/icon-save.png')}
                style={{ width: x(33), height: x(33), marginTop: y(17) }}
                resizeMode="contain"
              />
              <Text
                style={{
                  fontFamily: FONT.adlam,
                  fontSize: x(9.538),
                  color: '#FFFFFF',
                  marginTop: y(7),
                }}
              >
                {saving ? 'Saving...' : 'Save Task'}
              </Text>
            </TouchableOpacity>

            {/* Deadline */}
            <Text
              style={{
                position: 'absolute',
                left: x(138),
                top: y(147),
                fontFamily: FONT.adlam,
                fontSize: x(12.847),
                color: ink,
              }}
            >
              Deadline
            </Text>
            <TouchableOpacity
              onPress={() => setDateSheetOpen(true)}
              activeOpacity={0.85}
              style={{
                position: 'absolute',
                left: x(138),
                top: y(172),
                width: x(195),
                height: y(37.878),
                borderRadius: x(3.507),
                backgroundColor: dark ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.88)',
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: x(14),
                paddingRight: x(10),
              }}
            >
              <Text
                style={{
                  flex: 1,
                  fontFamily: FONT.adlam,
                  fontSize: x(11.223),
                  color: ink,
                }}
                numberOfLines={1}
              >
                {formatFullDate(dueDate)}
              </Text>
              <Image
                source={require('@/assets/figma/icon-dropdown.png')}
                style={{
                  width: x(16.835),
                  height: x(16.835),
                  tintColor: dark ? undefined : '#4A5A73',
                }}
                resizeMode="contain"
              />
            </TouchableOpacity>

            {/* Task Title */}
            <Image
              source={require('@/assets/figma/input-union.png')}
              style={{
                position: 'absolute',
                left: x(41),
                top: y(245),
                width: x(309),
                height: y(64.138),
                opacity: dark ? 1 : 0.16,
              }}
              resizeMode="stretch"
            />
            <Text
              style={{
                position: 'absolute',
                left: x(69),
                top: y(252),
                fontFamily: FONT.adlam,
                fontSize: x(11.754),
                lineHeight: y(15),
                color: ink,
              }}
            >
              Task Title
            </Text>
            <TextInput
              value={title}
              onChangeText={(value) => {
                markEdited();
                setTitle(value);
                if (value.trim()) setTitleError('');
              }}
              onFocus={() => scrollToField(270)}
              onBlur={() => blurField(270)}
              placeholder="Example: Write the weekly report"
              placeholderTextColor={dark ? 'rgba(255,255,255,0.33)' : 'rgba(20,33,61,0.45)'}
              style={{
                position: 'absolute',
                left: x(59),
                top: y(270),
                width: x(272),
                height: y(30),
                fontFamily: FONT.adlam,
                fontSize: x(12.847),
                color: ink,
                padding: 0,
              }}
            />
            {titleError ? (
              <Text
                style={{
                  position: 'absolute',
                  left: x(59),
                  top: y(310),
                  fontFamily: FONT.acme,
                  fontSize: x(11),
                  color: '#F78585',
                }}
              >
                {titleError}
              </Text>
            ) : null}

            {/* Description */}
            <Image
              source={require('@/assets/figma/input-union-tall.png')}
              style={{
                position: 'absolute',
                left: x(41),
                top: y(325),
                width: x(309),
                height: y(114.862),
                opacity: dark ? 1 : 0.16,
              }}
              resizeMode="stretch"
            />
            <Text
              style={{
                position: 'absolute',
                left: x(69),
                top: y(332),
                fontFamily: FONT.adlam,
                fontSize: x(11.754),
                lineHeight: y(15),
                color: ink,
              }}
            >
              Description
            </Text>
            <TextInput
              value={description}
              onChangeText={(value) => {
                markEdited();
                setDescription(value);
              }}
              onFocus={() => scrollToField(350)}
              onBlur={() => blurField(350)}
              placeholder="Write the task details…"
              placeholderTextColor={dark ? 'rgba(255,255,255,0.33)' : 'rgba(20,33,61,0.45)'}
              multiline
              style={{
                position: 'absolute',
                left: x(59),
                top: y(350),
                width: x(272),
                height: y(80),
                fontFamily: FONT.adlam,
                fontSize: x(12.847),
                color: ink,
                padding: 0,
                textAlignVertical: 'top',
              }}
            />

            {/* Category */}
            <Text
              style={{
                position: 'absolute',
                left: x(57),
                top: y(456),
                fontFamily: FONT.adlam,
                fontSize: x(16),
                color: ink,
              }}
            >
              Category
            </Text>
            <TouchableOpacity
              onPress={() => setCategorySheetOpen(true)}
              activeOpacity={0.85}
              style={{
                position: 'absolute',
                left: x(56),
                top: y(486),
                width: x(278),
                height: y(54),
                borderRadius: x(5),
                backgroundColor: dark ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.88)',
                flexDirection: 'row',
                alignItems: 'center',
                paddingLeft: x(27),
                paddingRight: x(13),
              }}
            >
              <View
                style={{
                  width: x(11),
                  height: x(11),
                  borderRadius: x(6),
                  backgroundColor: selectedCategory?.color ?? '#AEB1B8',
                }}
              />
              <Text
                style={{
                  flex: 1,
                  marginLeft: x(18),
                  fontFamily: FONT.adlam,
                  fontSize: x(16),
                  color: ink,
                }}
                numberOfLines={1}
              >
                {selectedCategory?.name ??
                  (categoriesLoading
                    ? 'Loading categories...'
                    : categoriesError
                      ? 'Categories unavailable'
                      : categoryId
                        ? 'Category unavailable'
                        : categories.length === 0
                          ? 'Create a category first'
                          : 'No category')}
              </Text>
              <Image
                source={require('@/assets/figma/icon-dropdown.png')}
                style={{
                  width: x(24),
                  height: x(24),
                  tintColor: dark ? undefined : '#4A5A73',
                }}
                resizeMode="contain"
              />
            </TouchableOpacity>

            {/* Priority */}
            <Text
              style={{
                position: 'absolute',
                left: x(57),
                top: y(553),
                fontFamily: FONT.adlam,
                fontSize: x(16),
                color: ink,
              }}
            >
              Priority
            </Text>
            {PRIORITIES.map((item) =>
              pill(
                item,
                582,
                priorityPill[item].left,
                priorityPill[item].width,
                priorityPill[item].bg,
                priorityPill[item].bg2,
                priorityPill[item].text,
                priority === item,
                () => { markEdited(); setPriority(item); },
                item === 'High'
              )
            )}

            {/* Status */}
            <Text
              style={{
                position: 'absolute',
                left: x(57),
                top: y(625),
                fontFamily: FONT.adlam,
                fontSize: x(16),
                color: ink,
              }}
            >
              Status
            </Text>
            {STATUSES.map((item) =>
              pill(
                item,
                654,
                statusPill[item].left,
                statusPill[item].width,
                statusPill[item].bg,
                undefined,
                statusPill[item].text,
                status === item,
                () => { markEdited(); setStatus(item); }
              )
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <DatePickerSheet
        visible={dateSheetOpen}
        value={dueDate}
        onClose={() => setDateSheetOpen(false)}
        onSelect={(value) => { markEdited(); setDueDate(value); }}
      />

      {/* Dropdown kategori */}
      <Modal
        visible={categorySheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCategorySheetOpen(false)}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(2,6,17,0.6)' }}
          activeOpacity={1}
          onPress={() => setCategorySheetOpen(false)}
        />
        <View
          style={{
            backgroundColor: dark ? '#101827' : '#FFFFFF',
            borderTopLeftRadius: x(28),
            borderTopRightRadius: x(28),
            paddingHorizontal: x(24),
            paddingTop: y(12),
            paddingBottom: y(32),
            maxHeight: windowHeight * 0.88,
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: x(44),
              height: y(5),
              borderRadius: x(3),
              backgroundColor: '#94A3B8',
              opacity: 0.5,
              marginBottom: y(16),
            }}
          />
          <Text
            style={{
              fontFamily: FONT.adlam,
              fontSize: x(18),
              color: ink,
              marginBottom: y(10),
            }}
          >
            Choose Category
          </Text>
          <ScrollView
            style={{ maxHeight: windowHeight * 0.55 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
          {categoriesLoading ? (
            <Text
              style={{
                fontFamily: FONT.acme,
                fontSize: x(13),
                color: sub,
                marginBottom: y(6),
              }}
            >
              Loading categories...
            </Text>
          ) : categoriesError ? (
            <View style={{ marginBottom: y(10) }}>
              <ErrorState message={categoriesError} onRetry={loadCategories} retrying={categoriesLoading} />
            </View>
          ) : categories.length === 0 ? (
            <Text
              style={{
                fontFamily: FONT.acme,
                fontSize: x(13),
                color: sub,
                marginBottom: y(6),
              }}
            >
              No categories yet. Create your first category to continue.
            </Text>
          ) : null}
          {categories.map((category) => (
            <TouchableOpacity
              key={category.id}
              onPress={() => {
                markEdited();
                setCategoryId(category.id);
                setCategorySheetOpen(false);
              }}
              activeOpacity={0.8}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: x(13),
                paddingVertical: y(15),
              }}
            >
              <View
                style={{
                  width: x(11),
                  height: x(11),
                  borderRadius: x(6),
                  backgroundColor: category.color,
                }}
              />
              <Text
                style={{
                  flex: 1,
                  fontFamily: FONT.adlam,
                  fontSize: x(16),
                  color: ink,
                }}
              >
                {category.name}
              </Text>
              {category.id === categoryId ? (
                <Ionicons name="checkmark-circle" size={22} color="#00FFDD" />
              ) : null}
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            onPress={() => {
              setCategorySheetOpen(false);
              router.push('/categories');
            }}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: x(13),
              paddingVertical: y(15),
            }}
          >
            <Ionicons name="add-circle-outline" size={22} color="#00FFDD" />
            <Text
              style={{
                flex: 1,
                fontFamily: FONT.adlam,
                fontSize: x(16),
                color: '#00FFDD',
              }}
            >
              Add new category
            </Text>
          </TouchableOpacity>
          </ScrollView>
        </View>
      </Modal>

      <FigmaNavbar
        active="tasks"
        onPress={(name) => router.navigate(`/(tabs)/${name}` as never)}
      />
    </FigmaBackground>
  );
}
