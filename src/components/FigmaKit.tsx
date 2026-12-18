import React from 'react';
import {
  Image,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nextBaselineHeight } from '@/lib/figmaScale';
import type { Priority, Task, TaskStatus } from '@/lib/types';
import { useTheme } from '@/lib/theme';

// Komponen persis dari frame Figma ARUNA (390x844).
// Semua ukuran di bawah adalah angka dari design context Figma,
// diskalakan ke lebar/tinggi layar perangkat.
export const FONT = {
  adlam: 'ADLaMDisplay_400Regular',
  acme: 'Acme_400Regular',
  aladin: 'Aladin_400Regular',
};

// Tinggi desain dibekukan di tinggi jendela terbesar yang pernah terlihat.
// Dua kasus dibedakan:
// - Viewport awal memang pendek (browser chrome / HP pendek): desain
//   di-fit ke tinggi itu sejak awal, elemen bawah tidak jatuh di luar layar.
// - Keyboard membuka -> jendela menyusut (adjustResize / viewport web),
//   tapi tinggi desain TIDAK ikut menyusut, jadi background dan layout
//   tidak gepeng. Konten yang tidak muat di atas keyboard bisa di-scroll.
let maxWindowHeight = 0;
let baselineWidth = 0;
let keyboardVisible = false;
Keyboard.addListener('keyboardDidShow', () => {
  keyboardVisible = true;
});
Keyboard.addListener('keyboardDidHide', () => {
  keyboardVisible = false;
});

function keyboardLikelyOpen(): boolean {
  if (keyboardVisible) return true;
  // Web: event Keyboard tidak ada; keyboard layar hampir selalu
  // berarti ada field yang sedang fokus saat window menyusut.
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const el = document.activeElement as HTMLElement | null;
    return (
      !!el &&
      (el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        el.isContentEditable)
    );
  }
  return false;
}

export function useFigmaScale() {
  const { width, height: windowHeight } = useWindowDimensions();
  const sx = width / 390;
  const widthChanged = Math.abs(width - baselineWidth) > 2;
  if (widthChanged) baselineWidth = width;
  maxWindowHeight = nextBaselineHeight(
    maxWindowHeight,
    windowHeight,
    widthChanged,
    keyboardLikelyOpen()
  );
  const height = maxWindowHeight;
  const sy = height / 844;
  // x/y stabil selama skala tidak berubah: callback yang
  // bergantung padanya (useFieldRise) tidak berubah tiap render
  // dan tidak memicu scroll ulang tanpa sebab.
  const x = React.useCallback((v: number) => v * sx, [sx]);
  const y = React.useCallback((v: number) => v * sy, [sy]);
  return { width, height, windowHeight, sx, sy, x, y };
}

// Konten naik saat keyboard membuka, background tetap fixed.
// Regresi v5/v6: scrollToField dipanggil di onFocus, tapi saat itu
// keyboard belum membuka sehingga tinggi konten == tinggi viewport dan
// scroll ter-clamp ke 0; sesudah keyboard naik tidak ada yang scroll lagi.
// Hook ini mengingat field yang difokus, lalu scroll ULANG setelah
// keyboard benar-benar membuka (event Keyboard di native, penyusutan
// window di web/Android adjustResize), dan memberi ruang scroll ekstra
// sebesar tinggi keyboard supaya field + tombol terjangkau di atasnya.
export function useFieldRise() {
  const { height, windowHeight, y } = useFigmaScale();
  const scrollRef = React.useRef<ScrollView>(null);
  const focusedTop = React.useRef<number | null>(null);
  const [kbHeight, setKbHeight] = React.useState(0);

  React.useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (e) =>
      setKbHeight(e.endCoordinates?.height ?? 0)
    );
    const hide = Keyboard.addListener(hideEvent, () => setKbHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Web & Android adjustResize: keyboard = window menyusut dari tinggi
  // desain yang dibekukan. iOS: window tidak menyusut, pakai event.
  const shrink = Math.max(0, height - windowHeight);
  const kbPad = Math.max(kbHeight, shrink);
  const kbPadRef = React.useRef(kbPad);
  kbPadRef.current = kbPad;

  const scrollToFocused = React.useCallback(() => {
    const top = focusedTop.current;
    if (top == null) return;
    scrollRef.current?.scrollTo({
      y: Math.max(0, y(top - 200)),
      animated: true,
    });
  }, [y]);

  // Scroll HANYA saat keyboard benar-benar membuka (kbPad berubah
  // naik melewati ambang), bukan tiap render. Keyboard menutup
  // tidak memaksa scroll ke 0: posisi user dibiarkan, konten yang
  // menyusut ter-clamp sendiri oleh ScrollView.
  const prevKbPad = React.useRef(0);
  React.useEffect(() => {
    const prev = prevKbPad.current;
    prevKbPad.current = kbPad;
    if (kbPad === prev || focusedTop.current == null) return;
    if (kbPad <= 40) return;
    const t = setTimeout(scrollToFocused, 60);
    return () => clearTimeout(t);
  }, [kbPad, scrollToFocused]);

  const focusField = React.useCallback(
    (top: number) => {
      focusedTop.current = top;
      // Keyboard sudah terbuka (pindah field): langsung naik.
      // Belum terbuka: effect di atas yang scroll sesudahnya.
      if (kbPadRef.current > 40) scrollToFocused();
    },
    [scrollToFocused]
  );

  // Field kehilangan fokus: lupakan, supaya perubahan keyboard
  // berikutnya tidak men-scroll ke field yang sudah ditinggalkan.
  const blurField = React.useCallback((top?: number) => {
    if (top === undefined || focusedTop.current === top) {
      focusedTop.current = null;
    }
  }, []);

  return {
    scrollRef,
    focusField,
    blurField,
    // Tinggi konten: desain utuh + ruang ekstra setinggi keyboard,
    // jadi field terbawah dan tombol bisa naik ke atas keyboard.
    contentHeight: Math.max(height, y(844)) + kbPad,
  };
}

export function FigmaBackground({
  image,
  children,
}: {
  image: number;
  children: React.ReactNode;
}) {
  // Background FIXED: lapisan absolut di luar ScrollView, tidak ikut
  // scroll dan tidak berubah saat keyboard naik (tinggi desain dibekukan,
  // keyboard hanya menutupi bagian bawahnya).
  // Tidak pernah di-stretch: aset background adalah versi expanded
  // (outpaint dari background asli Figma, rasio 0.40) yang lebih tinggi
  // dari frame, dipasang cover selebar layar dan di-anchor ke atas.
  // Layar lebih pendek -> bagian bawah gambar ter-crop layar.
  // Layar sangat tinggi -> cover mengisi penuh, crop sisi sangat kecil.
  // Proporsi artwork (bulan, rumah, rusa) selalu utuh.
  const { width, height } = useFigmaScale();
  const { dark } = useTheme();
  return (
    <View style={[styles.flex, { overflow: 'hidden' }]}>
      <Image
        source={image}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width,
          height: Math.max(height, width / 0.4),
        }}
        resizeMode="cover"
      />
      {!dark ? (
        // Tema terang: veil fajar di atas artwork malam Figma.
        // Panel/kartu/field ikut jadi terang dengan teks gelap
        // (lihat pemakaian useTheme di tiap layar), jadi seluruh
        // layar terang, bukan cuma latarnya.
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width,
            height: Math.max(height, width / 0.4),
            backgroundColor: 'rgba(216,236,244,0.58)',
          }}
        />
      ) : null}
      {children}
    </View>
  );
}

// Judul layar: ADLaM 27.194, rata kanan di sekitar x=275 (tengah 50%+80.5)
export function FigmaTitle({ text, top = 56 }: { text: string; top?: number }) {
  const { x, y } = useFigmaScale();
  const { dark } = useTheme();
  return (
    <Text
      style={{
        position: 'absolute',
        top: y(top),
        left: x(150),
        right: x(24),
        textAlign: 'right',
        fontFamily: FONT.adlam,
        fontSize: x(27.194),
        color: dark ? '#FFFFFF' : '#14213D',
      }}
      numberOfLines={1}
    >
      {text}
    </Text>
  );
}

export function FigmaBack({
  onPress,
  left = 27,
  top = 57,
}: {
  onPress: () => void;
  left?: number;
  top?: number;
}) {
  const { x, y } = useFigmaScale();
  const { dark } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      hitSlop={12}
      style={{ position: 'absolute', left: x(left), top: y(top), zIndex: 5 }}
    >
      <Image
        source={require('@/assets/figma/icon-chevron.png')}
        style={{
          width: x(33),
          height: x(33),
          transform: [{ rotate: '-90deg' }],
          tintColor: dark ? undefined : '#14213D',
        }}
        resizeMode="contain"
      />
    </TouchableOpacity>
  );
}

// Teks gradasi vertikal seperti heading Figma (putih -> warna aksen)
export function GradientLine({
  text,
  fontSize,
  to,
  left,
  top,
  fontFamily = FONT.adlam,
  width = 320,
}: {
  text: string;
  fontSize: number;
  to: string;
  left: number;
  top: number;
  fontFamily?: string;
  width?: number;
}) {
  const { x, y } = useFigmaScale();
  const { dark } = useTheme();
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const h = fontSize * 1.35;
  // Di tema terang gradasi putih->aksen pucat hilang di veil fajar;
  // pakai navy -> teal gelap supaya heading tetap terbaca.
  const from = dark ? '#FFFFFF' : '#14213D';
  const accent = dark ? to : '#0F766E';
  return (
    <Svg
      width={x(width)}
      height={y(h)}
      style={{ position: 'absolute', left: x(left), top: y(top) }}
      pointerEvents="none"
    >
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="0.55" stopColor={from} />
          <Stop offset="1" stopColor={accent} />
        </LinearGradient>
      </Defs>
      <SvgText
        x={0}
        y={y(fontSize)}
        fontFamily={fontFamily}
        fontSize={x(fontSize)}
        fill={`url(#${id})`}
      >
        {text}
      </SvgText>
    </Svg>
  );
}

// Tombol gradasi Login/Register: 268x57, radius 100, #01c6f5 -> #00dad2
export function GradientButton({
  text,
  top,
  onPress,
  disabled,
}: {
  text: string;
  top: number;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { x, y } = useFigmaScale();
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      style={{
        position: 'absolute',
        top: y(top),
        left: x(61),
        width: x(268),
        height: y(57),
        opacity: disabled ? 0.7 : 1,
      }}
    >
      <Svg width={x(268)} height={y(57)} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#01C6F5" />
            <Stop offset="1" stopColor="#00DAD2" />
          </LinearGradient>
        </Defs>
        <Rect
          x={0}
          y={0}
          width={x(268)}
          height={y(57)}
          rx={x(28.5)}
          fill={`url(#${id})`}
        />
      </Svg>
      <Text
        style={{
          flex: 1,
          textAlign: 'center',
          textAlignVertical: 'center',
          fontFamily: FONT.adlam,
          fontSize: x(20.722),
          color: '#FFFFFF',
          lineHeight: y(57),
        }}
      >
        {text}
      </Text>
    </TouchableOpacity>
  );
}

// Warna chip persis Figma
export const priorityChip: Record<
  Priority,
  { bg: string; bg2?: string; text: string; accent: string }
> = {
  High: { bg: '#F78585', bg2: '#FF5555', text: '#FFFFFF', accent: '#FF5555' },
  Medium: { bg: '#F7F3A4', text: '#727272', accent: '#F7F3A4' },
  Low: { bg: '#53E1B1', text: '#FFFFFF', accent: '#53E1B1' },
};

export const statusChip: Record<TaskStatus, { bg: string; text: string }> = {
  Todo: { bg: '#AEB1B8', text: '#FFFFFF' },
  'In Progress': { bg: '#9CBEF4', text: '#FFFFFF' },
  Done: { bg: '#53E1B1', text: '#FFFFFF' },
};

// Chip kecil Acme 8.254, tinggi 11.923, radius 8.254
export function FigmaChip({
  text,
  bg,
  bg2,
  color,
  scale = 1,
  active,
  onPress,
}: {
  text: string;
  bg: string;
  bg2?: string;
  color: string;
  scale?: number;
  active?: boolean;
  onPress?: () => void;
}) {
  const { x } = useFigmaScale();
  const { dark } = useTheme();
  const h = 11.923 * scale;
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const content = (
    <View
      style={{
        height: x(h),
        minWidth: x(36.686 * scale),
        paddingHorizontal: x(7 * scale),
        borderRadius: x(8.254 * scale),
        backgroundColor: bg2 ? 'transparent' : bg,
        borderWidth: active ? 1.2 : 0,
        borderColor: dark ? '#FFFFFF' : '#14213D',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        opacity: active === false ? 0.75 : 1,
      }}
    >
      {bg2 ? (
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor={bg} />
              <Stop offset="1" stopColor={bg2} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      ) : null}
      <Text
        style={{
          fontFamily: FONT.acme,
          fontSize: x(8.254 * scale),
          lineHeight: x(h),
          color,
        }}
        numberOfLines={1}
      >
        {text}
      </Text>
    </View>
  );
  if (!onPress) return content;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8} hitSlop={6}>
      {content}
    </TouchableOpacity>
  );
}

// Fase bulan status persis Figma: Todo ring abu, In Progress teal menyala,
// Done emas penuh menyala. Tap untuk siklus status.
export function FigmaMoon({
  status,
  onPress,
  big = false,
}: {
  status: TaskStatus;
  onPress?: () => void;
  big?: boolean;
}) {
  const { x } = useFigmaScale();
  const box = big ? 31 : 28.432;
  const inner = (
    <View
      style={{
        width: x(box),
        height: x(box),
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {status !== 'Todo' ? (
        <Image
          source={
            status === 'Done'
              ? require('@/assets/figma/moon-glow-gold.png')
              : require('@/assets/figma/moon-glow-teal.png')
          }
          style={{ position: 'absolute', width: x(box), height: x(box) }}
          resizeMode="contain"
        />
      ) : null}
      {status === 'Todo' ? (
        <Image
          source={require('@/assets/figma/moon-ring-gray.png')}
          style={{ width: x(15.592), height: x(15.592) }}
          resizeMode="contain"
        />
      ) : null}
      {status === 'In Progress' ? (
        <>
          <Image
            source={require('@/assets/figma/moon-ring-teal.png')}
            style={{ position: 'absolute', width: x(15.592), height: x(15.592) }}
            resizeMode="contain"
          />
          <Image
            source={require('@/assets/figma/moon-fill-teal.png')}
            style={{ width: x(10.089), height: x(10.089) }}
            resizeMode="contain"
          />
        </>
      ) : null}
      {status === 'Done' ? (
        <Image
          source={require('@/assets/figma/moon-fill-gold.png')}
          style={{ width: x(15.592), height: x(15.592) }}
          resizeMode="contain"
        />
      ) : null}
    </View>
  );
  if (!onPress) return inner;
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7} hitSlop={10}>
      {inner}
    </TouchableOpacity>
  );
}

// Baris tugas persis Figma. variant 'list' 310x55.947, 'calendar' 338x61.
export function FigmaTaskRow({
  task,
  variant = 'list',
  onPress,
  onCycleStatus,
}: {
  task: Task;
  variant?: 'list' | 'calendar';
  onPress: () => void;
  onCycleStatus: () => void;
}) {
  const { x } = useFigmaScale();
  const { dark } = useTheme();
  const cal = variant === 'calendar';
  const w = cal ? 338 : 310;
  const h = cal ? 61 : 55.947;
  const priority = priorityChip[task.priority];
  const status = statusChip[task.status];
  const done = task.status === 'Done';
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={{
        width: x(w),
        height: x(h),
        borderRadius: x(cal ? 17 : 15.592),
        backgroundColor: dark
          ? cal
            ? 'rgba(31,31,34,0.56)'
            : 'rgba(0,0,0,0.56)'
          : 'rgba(255,255,255,0.9)',
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: x(cal ? 33 : 30.27),
        paddingRight: x(cal ? 10 : 12),
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: x(cal ? 18 : 16.51),
          top: x(cal ? 10 : 9.17),
          width: Math.max(2, x(cal ? 3 : 2.751)),
          height: x(cal ? 41 : 37.604),
          borderRadius: x(3),
          backgroundColor: priority.accent,
        }}
      />
      <View style={{ flex: 1, gap: x(cal ? 7 : 8) }}>
        <Text
          numberOfLines={1}
          style={{
            fontFamily: FONT.adlam,
            fontSize: x(cal ? 13.03 : 11.951),
            color: dark ? '#FFFFFF' : '#14213D',
            textDecorationLine: done ? 'line-through' : 'none',
            opacity: done ? 0.75 : 1,
          }}
        >
          {task.title}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: x(9) }}>
          <FigmaChip
            text={task.priority}
            bg={priority.bg}
            bg2={priority.bg2}
            color={priority.text}
            scale={cal ? 1.09 : 1}
          />
          <FigmaChip
            text={task.status}
            bg={status.bg}
            color={status.text}
            scale={cal ? 1.09 : 1}
          />
          {task.categories ? (
            <Text
              style={{
                fontFamily: FONT.acme,
                fontSize: x(cal ? 9 : 8.254),
                color: dark ? '#FFFFFF' : '#4A5A73',
              }}
              numberOfLines={1}
            >
              {task.categories.name}
            </Text>
          ) : null}
        </View>
      </View>
      <FigmaMoon status={task.status} onPress={onCycleStatus} big={cal} />
    </TouchableOpacity>
  );
}

// Navbar bawah persis Figma: bar #1F1F22 tinggi 85 dengan lekukan di tab
// aktif, lingkaran 56 naik, glow teal, ikon 33, label ADLaM 12.
export const NAV_TABS = [
  { name: 'dashboard', label: 'Dashboard', icon: require('@/assets/figma/nav-home.png'), center: 62.5, iconTop: 16 },
  { name: 'tasks', label: 'Tasks', icon: require('@/assets/figma/nav-todo.png'), center: 151.5, iconTop: 16 },
  { name: 'calendar', label: 'Calendar', icon: require('@/assets/figma/nav-calendar.png'), center: 240.5, iconTop: 16 },
  { name: 'profile', label: 'Profile', icon: require('@/assets/figma/nav-person.png'), center: 330, iconTop: 12 },
] as const;

export function FigmaNavbar({
  active,
  onPress,
  bottomInset,
}: {
  active: string;
  onPress: (name: string) => void;
  bottomInset?: number;
}) {
  const { width, x, y } = useFigmaScale();
  // Layar stack (Categories/Edit Profile/Task Form/Detail) memakai
  // navbar ini langsung; inset aman diambil sendiri supaya bar
  // tidak menimpa gesture bar di perangkat ber-notch.
  const insets = useSafeAreaInsets();
  const inset = bottomInset ?? insets.bottom;
  const { dark } = useTheme();
  const activeTab = NAV_TABS.find((t) => t.name === active) ?? NAV_TABS[0];
  const c = activeTab.center;
  // Path lekukan dari aset Subtract Figma, digeser ke tengah tab aktif
  const notch = `M390 0 L390 85 L0 85 L0 45 C0 20.147 20.147 0 45 0 L${c - 55} 0 C${c - 33.8} 6.163 ${c - 43.1} 50.5 ${c - 0.4} 50.5 C${c + 43.5} 50.5 ${c + 31.4} 5.524 ${c + 55} 0 L345 0 C369.853 0 390 20.147 390 45 Z`;
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: y(85) + inset,
      }}
      pointerEvents="box-none"
    >
      <Image
        source={require('@/assets/figma/nav-glow.png')}
        style={{
          position: 'absolute',
          left: x(c - 52.5),
          top: y(-41),
          width: x(105),
          height: x(105),
        }}
        resizeMode="contain"
      />
      <Svg
        width={width}
        height={y(85) + inset}
        viewBox={`0 0 390 ${85 + inset / Math.max(y(1), 0.01)}`}
        preserveAspectRatio="none"
        style={{ position: 'absolute', bottom: 0, left: 0 }}
      >
        <Path d={notch} fill={dark ? '#1F1F22' : '#F2F7F9'} />
      </Svg>
      <Image
        source={require('@/assets/figma/nav-shadow.png')}
        style={{
          position: 'absolute',
          left: x(c - 52),
          top: y(42),
          width: x(104),
          height: x(28),
          opacity: dark ? 0.75 : 0.25,
        }}
        resizeMode="contain"
      />
      <Image
        source={require('@/assets/figma/nav-circle.png')}
        style={{
          position: 'absolute',
          left: x(c - 28),
          top: y(-14),
          width: x(56),
          height: x(56),
        }}
        resizeMode="contain"
      />
      {NAV_TABS.map((tab) => {
        const focused = tab.name === active;
        return (
          <TouchableOpacity
            key={tab.name}
            onPress={() => onPress(tab.name)}
            activeOpacity={0.8}
            style={{
              position: 'absolute',
              left: x(tab.center - 45),
              top: 0,
              width: x(90),
              height: y(85),
              alignItems: 'center',
            }}
          >
            <Image
              source={tab.icon}
              style={{
                position: 'absolute',
                top: y(focused ? -3 : tab.iconTop),
                width: x(33),
                height: x(33),
                opacity: focused ? 1 : 0.85,
                // Ikon Figma putih: di navbar terang yang tidak aktif
                // di-tint gelap, yang aktif tetap putih di lingkaran teal.
                tintColor: !dark && !focused ? '#4A5A73' : undefined,
              }}
              resizeMode="contain"
            />
            <Text
              style={{
                position: 'absolute',
                top: y(59),
                fontFamily: FONT.adlam,
                fontSize: x(11.5),
                lineHeight: y(15),
                color: focused
                  ? dark
                    ? '#FFFFFF'
                    : '#0F766E'
                  : dark
                    ? '#AEB1B8'
                    : '#64748B',
                textAlign: 'center',
              }}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, overflow: 'hidden' },
});

// Field auth kaca Figma: 319x55 radius 20 bg hitam 40%, ikon 20,
// label ADLaM 11.754, teks ADLaM 16.684
export function AuthField({
  label,
  icon,
  top,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  keyboardType,
  autoCapitalize,
  error,
  onFocus,
  onBlur,
}: {
  label: string;
  icon: number;
  top: number;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'sentences';
  error?: string;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const { x, y } = useFigmaScale();
  const { dark } = useTheme();
  const [hidden, setHidden] = React.useState(true);
  return (
    <View style={{ position: 'absolute', left: x(35), top: y(top), width: x(319) }}>
      <View
        style={{
          height: y(55),
          borderRadius: x(20),
          backgroundColor: dark ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.88)',
          flexDirection: 'row',
          alignItems: 'center',
          paddingLeft: x(22),
          paddingRight: x(14),
        }}
      >
        <Image
          source={icon}
          style={{
            width: x(20),
            height: x(20),
            tintColor: dark ? undefined : '#4A5A73',
          }}
          resizeMode="contain"
        />
        <View style={{ flex: 1, marginLeft: x(20), justifyContent: 'center' }}>
          <Text
            style={{
              fontFamily: FONT.adlam,
              fontSize: x(11.754),
              color: dark ? '#FFFFFF' : '#14213D',
              marginLeft: x(-9),
              // Chip latar tipis: label tidak tertimpa grafik
              // bulan/background terang di belakang field.
              alignSelf: 'flex-start',
              backgroundColor: dark
                ? 'rgba(2,10,20,0.55)'
                : 'rgba(255,255,255,0.75)',
              borderRadius: x(999),
              paddingHorizontal: x(8),
              paddingVertical: y(1),
              overflow: 'hidden',
            }}
          >
            {label}
          </Text>
          <TextInput
            value={value}
            onChangeText={onChangeText}
            placeholder={placeholder}
            placeholderTextColor={dark ? 'rgba(255,255,255,0.45)' : 'rgba(20,33,61,0.45)'}
            secureTextEntry={secureTextEntry ? hidden : false}
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            onFocus={onFocus}
            onBlur={onBlur}
            style={{
              fontFamily: FONT.adlam,
              fontSize: x(16.684),
              color: dark ? '#FFFFFF' : '#14213D',
              padding: 0,
              margin: 0,
              height: y(24),
            }}
          />
        </View>
        {secureTextEntry ? (
          <TouchableOpacity
            onPress={() => setHidden(!hidden)}
            hitSlop={10}
            activeOpacity={0.7}
          >
            <Image
              source={require('@/assets/figma/icon-blind.png')}
              style={{
                width: x(15.581),
                height: x(15.581),
                opacity: hidden ? 1 : 0.45,
                tintColor: dark ? undefined : '#4A5A73',
              }}
              resizeMode="contain"
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? (
        <Text
          style={{
            fontFamily: FONT.acme,
            fontSize: x(11),
            color: '#FFB3B3',
            marginTop: y(3),
            marginLeft: x(20),
            alignSelf: 'flex-start',
            backgroundColor: 'rgba(60,4,10,0.72)',
            borderRadius: x(999),
            paddingHorizontal: x(8),
            paddingVertical: y(1),
            overflow: 'hidden',
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
