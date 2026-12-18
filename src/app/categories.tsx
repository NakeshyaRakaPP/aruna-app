import { Ionicons } from '@expo/vector-icons';
import { confirmAction, showInfo } from '@/components/ConfirmDialog';
import { useFocusEffect, useRouter } from 'expo-router';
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
import {
  ErrorState,
  FONT,
  FigmaBack,
  FigmaBackground,
  FigmaNavbar,
  FigmaTitle,
  useFigmaScale,
} from '@/components';
import { fetchCategories, fetchTasks } from '@/lib/data';
import { goBackOr } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import type { Category } from '@/lib/types';

// Empat warna persis frame Figma
const FIGMA_COLORS = [
  {
    value: '#9CBEF4',
    swatch: require('@/assets/figma/swatch-blue.png'),
    row: require('@/assets/figma/row-blue.png'),
  },
  {
    value: '#FFE590',
    swatch: require('@/assets/figma/swatch-yellow.png'),
    row: require('@/assets/figma/row-yellow.png'),
  },
  {
    value: '#C376FF',
    swatch: require('@/assets/figma/swatch-purple.png'),
    row: require('@/assets/figma/row-purple.png'),
  },
  {
    value: '#53E1B1',
    swatch: require('@/assets/figma/swatch-green.png'),
    row: require('@/assets/figma/row-green.png'),
  },
];

// Ikon baris dari warna kategori; warna lama dipetakan ke keluarga terdekat
function rowIcon(color: string) {
  const exact = FIGMA_COLORS.find(
    (c) => c.value.toLowerCase() === color.toLowerCase()
  );
  if (exact) return exact.row;
  const legacy: Record<string, number> = {
    '#60a5fa': 0,
    '#facc15': 1,
    '#a78bfa': 2,
    '#34d399': 3,
  };
  const idx = legacy[color.toLowerCase()];
  return idx !== undefined ? FIGMA_COLORS[idx].row : null;
}

function accentColor(color: string) {
  const exact = FIGMA_COLORS.find(
    (c) => c.value.toLowerCase() === color.toLowerCase()
  );
  if (exact) return exact.value;
  const legacy: Record<string, string> = {
    '#60a5fa': '#9CBEF4',
    '#facc15': '#FFE590',
    '#a78bfa': '#C376FF',
    '#34d399': '#53E1B1',
  };
  return legacy[color.toLowerCase()] ?? color;
}

// Categories persis frame Figma: field Add Category, swatch menyala,
// baris kategori, tombol Add Category besar
export default function CategoriesScreen() {
  const router = useRouter();
  const { dark } = useTheme();
  const { x, y, windowHeight } = useFigmaScale();
  const ink = dark ? '#FFFFFF' : '#14213D';
  const sub = dark ? '#AEB1B8' : '#4A5A73';
  const [categories, setCategories] = useState<Category[]>([]);
  const [taskCounts, setTaskCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Error khusus hitungan tugas: kategori yang berhasil dimuat
  // tetap ditampilkan, hanya hitungannya yang tidak diketahui.
  const [countsError, setCountsError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const generation = useRef(0);
  const [name, setName] = useState('');
  const [color, setColor] = useState(FIGMA_COLORS[0].value);
  const [nameError, setNameError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const [editError, setEditError] = useState('');
  const [renaming, setRenaming] = useState(false);
  const [editColor, setEditColor] = useState(FIGMA_COLORS[0].value);

  const load = useCallback(async () => {
    const gen = ++generation.current;
    setRetrying(true);
    try {
      const [categoryResult, taskResult] = await Promise.all([
        fetchCategories(),
        fetchTasks(),
      ]);
      if (gen !== generation.current) return;
      // Kategori lama dipertahankan kalau muat ulang gagal.
      setCategories((prev) =>
        categoryResult.error && prev.length > 0 ? prev : categoryResult.data
      );
      if (!taskResult.error) {
        const counts: Record<string, number> = {};
        taskResult.data.forEach((task) => {
          if (task.category_id)
            counts[task.category_id] = (counts[task.category_id] ?? 0) + 1;
        });
        setTaskCounts(counts);
      }
      setLoadError(categoryResult.error);
      setCountsError(taskResult.error);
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
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        generation.current++;
      };
    }, [load])
  );

  const duplicateName = (value: string, exceptId?: string) =>
    categories.some(
      (c) =>
        c.id !== exceptId &&
        c.name.trim().toLowerCase() === value.trim().toLowerCase()
    );

  const handleAdd = async () => {
    if (!name.trim()) {
      setNameError('Category name is required');
      return;
    }
    if (duplicateName(name)) {
      setNameError('A category with this name already exists');
      return;
    }
    setNameError('');
    setSaving(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) {
        showInfo(
          'Could not add category',
          userError?.message ??
            'Your session could not be verified. Please log in again.'
        );
        return;
      }
      const { error } = await supabase.from('categories').insert({
        user_id: user.id,
        name: name.trim(),
        color,
      });
      if (error) {
        showInfo(
          'Could not add category',
          /duplicate|unique/i.test(error.message)
            ? 'A category with this name already exists.'
            : error.message
        );
        return;
      }
      setName('');
      load();
    } catch (e) {
      showInfo(
        'Could not add category',
        e instanceof Error ? e.message : 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setEditName(category.name);
    setEditError('');
    setEditColor(accentColor(category.color));
  };

  const handleRename = async () => {
    if (!editing) return;
    if (!editName.trim()) {
      setEditError('Category name is required');
      return;
    }
    if (duplicateName(editName, editing.id)) {
      setEditError('A category with this name already exists');
      return;
    }
    setEditError('');
    setRenaming(true);
    try {
      const { data, error } = await supabase
        .from('categories')
        .update({ name: editName.trim(), color: editColor })
        .eq('id', editing.id)
        .select('id');
      if (!error && (!data || data.length === 0)) {
        showInfo(
          'Could not update category',
          'This category no longer exists.'
        );
        setEditing(null);
        load();
        return;
      }
      if (error) {
        showInfo(
          'Could not update category',
          /duplicate|unique/i.test(error.message)
            ? 'A category with this name already exists.'
            : error.message
        );
        return;
      }
      setEditing(null);
      load();
    } catch (e) {
      showInfo(
        'Could not update category',
        e instanceof Error ? e.message : 'Please try again.'
      );
    } finally {
      setRenaming(false);
    }
  };

  const deletingRef = useRef<Set<string>>(new Set());
  const confirmDelete = async (category: Category) => {
    if (deletingRef.current.has(category.id)) return;
    deletingRef.current.add(category.id);
    try {
    const count = taskCounts[category.id] ?? 0;
    const ok = await confirmAction({
      title: 'Delete category',
      message: countsError
        ? `Delete "${category.name}"? Its tasks will stay, but without a category.`
        : count > 0
          ? `"${category.name}" has ${count} task(s). The tasks will stay, but without a category.`
          : `Delete "${category.name}"?`,
      confirmText: 'Delete',
      destructive: true,
    });
    if (!ok) return;
    try {
      const { data, error } = await supabase
        .from('categories')
        .delete()
        .eq('id', category.id)
        .select('id');
      if (error) showInfo('Delete failed', error.message);
      else if (!data || data.length === 0) {
        showInfo('Delete failed', 'This category no longer exists.');
        load();
      } else load();
    } catch (e) {
      showInfo(
        'Delete failed',
        e instanceof Error ? e.message : 'Please try again.'
      );
    }
    } finally {
      deletingRef.current.delete(category.id);
    }
  };

  const renderSwatches = (
    selected: string,
    onPick: (value: string) => void,
    top?: number
  ) => (
    <View
      style={
        top !== undefined
          ? { position: 'absolute', left: x(61), top: y(top), flexDirection: 'row', gap: x(9) }
          : { flexDirection: 'row', gap: x(9) }
      }
    >
      {FIGMA_COLORS.map((item) => (
        <TouchableOpacity
          key={item.value}
          onPress={() => onPick(item.value)}
          activeOpacity={0.85}
          style={{
            width: x(60),
            height: x(60),
            opacity: selected === item.value ? 1 : 0.55,
          }}
        >
          <Image
            source={item.swatch}
            style={{ width: x(60), height: x(60) }}
            resizeMode="contain"
          />
          {selected === item.value ? (
            <View
              style={{
                position: 'absolute',
                left: x(14),
                top: x(14),
                width: x(32),
                height: x(32),
                borderRadius: x(16),
                borderWidth: 1.5,
                borderColor: '#FFFFFF',
              }}
            />
          ) : null}
        </TouchableOpacity>
      ))}
    </View>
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
        <Image
          source={require('@/assets/figma/panel-categories.png')}
          style={{
            position: 'absolute',
            left: x(26),
            top: y(119),
            width: x(338),
            height: y(558),
            opacity: dark ? 1 : 0.16,
            transform: [{ rotate: '180deg' }],
          }}
          resizeMode="stretch"
        />
        <FigmaBack onPress={() => goBackOr(router, '/(tabs)/profile')} left={57} top={57} />
        <FigmaTitle text="Categories" />

        {/* Add Category field */}
        <Image
          source={require('@/assets/figma/cat-union.png')}
          style={{
            position: 'absolute',
            left: x(48),
            top: y(145),
            width: x(294),
            height: y(64),
            opacity: dark ? 1 : 0.16,
          }}
          resizeMode="stretch"
        />
        <Text
          style={{
            position: 'absolute',
            left: x(76),
            top: y(150),
            fontFamily: FONT.adlam,
            fontSize: x(11.754),
            color: ink,
          }}
        >
          Add Category
        </Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Category name, e.g. Health"
          placeholderTextColor={dark ? 'rgba(255,255,255,0.33)' : 'rgba(20,33,61,0.45)'}
          style={{
            position: 'absolute',
            left: x(66),
            top: y(170),
            width: x(260),
            height: y(30),
            fontFamily: FONT.adlam,
            fontSize: x(12.847),
            color: ink,
            padding: 0,
          }}
        />
        {nameError ? (
          <Text
            style={{
              position: 'absolute',
              left: x(66),
              top: y(210),
              fontFamily: FONT.acme,
              fontSize: x(11),
              color: '#F78585',
            }}
          >
            {nameError}
          </Text>
        ) : null}

        <Text
          style={{
            position: 'absolute',
            left: x(61),
            top: y(nameError ? 235 : 217),
            fontFamily: FONT.adlam,
            fontSize: x(11.754),
            color: ink,
          }}
        >
          Choose Color
        </Text>
        {renderSwatches(color, setColor, nameError ? 258 : 240)}

        <ScrollView
          style={{ flex: 1, marginTop: y(nameError ? 410 : 392) }}
          contentContainerStyle={{
            paddingBottom: y(130),
            alignItems: 'center',
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {loading && categories.length === 0 ? (
            <Text
              style={{
                fontFamily: FONT.adlam,
                fontSize: x(14),
                color: sub,
                marginTop: y(30),
              }}
            >
              Loading categories...
            </Text>
          ) : loadError && categories.length === 0 ? (
            <View style={{ width: x(338), marginTop: y(10) }}>
              <ErrorState message={loadError} onRetry={load} retrying={retrying} />
            </View>
          ) : categories.length === 0 && !countsError ? (
            <View style={{ alignItems: 'center', paddingHorizontal: x(44), marginTop: y(6) }}>
              <Text style={{ fontFamily: FONT.adlam, fontSize: x(16), color: ink, textAlign: 'center' }}>
                No categories yet
              </Text>
              <Text style={{ fontFamily: FONT.acme, fontSize: x(12), color: sub, textAlign: 'center', marginTop: y(6) }}>
                Name your first category above, pick a color, then tap Add Category.
              </Text>
            </View>
          ) : (
            <View style={{ gap: y(8), alignItems: 'center' }}>
              {loadError || countsError ? (
                <View style={{ width: x(338), marginBottom: y(4) }}>
                  <ErrorState
                    message={
                      loadError ??
                      `Categories loaded, but task counts could not be checked: ${countsError}`
                    }
                    onRetry={load}
                    retrying={retrying}
                    compact
                  />
                </View>
              ) : null}
              {categories.map((category) => {
                const icon = rowIcon(category.color);
                return (
                  <View
                    key={category.id}
                    style={{
                      width: x(294),
                      height: y(53.059),
                      borderRadius: x(14.787),
                      backgroundColor: dark ? 'rgba(31,31,34,0.56)' : 'rgba(255,255,255,0.9)',
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingLeft: x(25),
                      paddingRight: x(14),
                    }}
                  >
                    <View
                      style={{
                        position: 'absolute',
                        left: x(15.66),
                        top: y(8.7),
                        width: Math.max(2, x(2.609)),
                        height: y(35.663),
                        borderRadius: x(3),
                        backgroundColor: accentColor(category.color),
                      }}
                    />
                    {icon ? (
                      <Image
                        source={icon}
                        style={{ width: x(38), height: x(38) }}
                        resizeMode="contain"
                      />
                    ) : (
                      <View
                        style={{
                          width: x(38),
                          height: x(38),
                          borderRadius: x(19),
                          backgroundColor: category.color,
                          opacity: 0.85,
                        }}
                      />
                    )}
                    <Text
                      style={{
                        flex: 1,
                        marginLeft: x(7),
                        fontFamily: FONT.adlam,
                        fontSize: x(18.89),
                        color: ink,
                      }}
                      numberOfLines={1}
                    >
                      {category.name}
                    </Text>
                    <TouchableOpacity
                      onPress={() => openEdit(category)}
                      hitSlop={10}
                      activeOpacity={0.8}
                    >
                      <Image
                        source={require('@/assets/figma/icon-pencil.png')}
                        style={{
                          width: x(13),
                          height: x(13),
                          tintColor: dark ? undefined : '#4A5A73',
                        }}
                        resizeMode="contain"
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => confirmDelete(category)}
                      hitSlop={10}
                      activeOpacity={0.8}
                      style={{ marginLeft: x(14) }}
                    >
                      <Image
                        source={require('@/assets/figma/icon-trash.png')}
                        style={{
                          width: x(13),
                          height: x(13),
                          tintColor: dark ? undefined : '#4A5A73',
                        }}
                        resizeMode="contain"
                      />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          )}

          {/* Tombol Add Category besar */}
          <TouchableOpacity
            onPress={handleAdd}
            disabled={saving}
            activeOpacity={0.85}
            style={{
              marginTop: y(22),
              width: x(304),
              height: y(62),
              borderTopLeftRadius: x(17),
              borderTopRightRadius: x(17),
              borderBottomLeftRadius: x(45),
              borderBottomRightRadius: x(45),
              backgroundColor: 'rgba(113,255,236,0.84)',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: x(14),
              opacity: saving ? 0.7 : 1,
            }}
          >
            <View style={{ width: x(19), height: x(19), alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: x(3.304), height: x(19), borderRadius: x(4), backgroundColor: '#1B2A4A', position: 'absolute' }} />
              <View style={{ width: x(19), height: x(3.304), borderRadius: x(4), backgroundColor: '#1B2A4A', position: 'absolute' }} />
            </View>
            <Text style={{ fontFamily: FONT.adlam, fontSize: x(19.228), color: '#1B2A4A' }}>
              {saving ? 'Adding...' : 'Add Category'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal rename kategori */}
      <Modal
        visible={!!editing}
        transparent
        animationType="slide"
        onRequestClose={() => setEditing(null)}
      >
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
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(2,6,17,0.6)' }}
          activeOpacity={1}
          onPress={() => setEditing(null)}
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
          <ScrollView
            style={{ maxHeight: windowHeight * 0.7 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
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
              marginBottom: y(14),
            }}
          >
            Edit Category
          </Text>
          <TextInput
            value={editName}
            onChangeText={(value) => {
              setEditName(value);
              if (editError) setEditError('');
            }}
            placeholder="Category name"
            placeholderTextColor={dark ? 'rgba(255,255,255,0.45)' : 'rgba(20,33,61,0.45)'}
            style={{
              height: y(54),
              borderRadius: x(5),
              backgroundColor: dark ? 'rgba(0,0,0,0.4)' : 'rgba(20,33,61,0.06)',
              paddingHorizontal: x(16),
              fontFamily: FONT.adlam,
              fontSize: x(16),
              color: ink,
              marginBottom: editError ? y(6) : y(16),
            }}
          />
          {editError ? (
            <Text
              style={{
                fontFamily: FONT.acme,
                fontSize: x(11.5),
                color: '#E5484D',
                marginBottom: y(12),
                marginLeft: x(4),
              }}
            >
              {editError}
            </Text>
          ) : null}
          {renderSwatches(editColor, setEditColor)}
          <TouchableOpacity
            onPress={handleRename}
            disabled={renaming}
            activeOpacity={0.85}
            style={{
              marginTop: y(20),
              height: y(57),
              borderRadius: x(100),
              backgroundColor: 'rgba(113,255,236,0.84)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontFamily: FONT.adlam, fontSize: x(17), color: '#1B2A4A' }}>
              {renaming ? 'Saving...' : 'Save Changes'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setEditing(null)}
            activeOpacity={0.8}
            style={{ alignItems: 'center', marginTop: y(14) }}
          >
            <Text style={{ fontFamily: FONT.adlam, fontSize: x(14), color: sub }}>
              Cancel
            </Text>
          </TouchableOpacity>
          </ScrollView>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      <FigmaNavbar
        active="profile"
        onPress={(name) => router.navigate(`/(tabs)/${name}` as never)}
      />
    </FigmaBackground>
  );
}
