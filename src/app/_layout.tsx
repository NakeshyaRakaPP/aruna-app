import { Acme_400Regular } from '@expo-google-fonts/acme';
import { ADLaMDisplay_400Regular, useFonts } from '@expo-google-fonts/adlam-display';
import { Aladin_400Regular } from '@expo-google-fonts/aladin';
import * as Linking from 'expo-linking';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Platform, Text, View } from 'react-native';
import '../../global.css';
import { ConfirmHost } from '@/components/ConfirmDialog';
import { FONT } from '@/components/FigmaKit';
import { resetToLogin } from '@/lib/navigation';
import {
  dispatchRecovery,
  getRecoveryState,
  parseAuthUrl,
  subscribeRecovery,
} from '@/lib/recovery';
import { supabase } from '@/lib/supabase';
import { ThemeProvider, useTheme } from '@/lib/theme';

// Link auth dari e-mail kembali ke app dengan token di URL
// (web: hash/query di origin, native: aruna://reset-password#...).
// Token ditukar MANUAL di sini (detectSessionInUrl mati, supaya
// tidak dikonsumsi dua kali):
// - type=recovery / route reset-password -> sesi recovery, marker
//   dipasang, user diarahkan ke layar reset-password,
// - token lain (konfirmasi e-mail, magic link) -> sesi biasa,
// - error= di URL (link kedaluwarsa/sudah dipakai) -> marker
//   TIDAK dipasang; layar reset menampilkan pesannya,
// - route reset tanpa token -> bukan recovery, tidak ditandai.
type AuthUrlOutcome =
  | { kind: 'ignored' }
  | { kind: 'recovery-ok' }
  | { kind: 'recovery-invalid' }
  | { kind: 'session-ok' };

async function handleAuthUrl(url: string): Promise<AuthUrlOutcome> {
  const parsed = parseAuthUrl(url);
  if (parsed.kind === 'none' || parsed.kind === 'reset-route-no-token') {
    return { kind: 'ignored' };
  }
  if (parsed.kind === 'error') {
    if (parsed.isRecovery) {
      dispatchRecovery({ type: 'RECOVERY_INVALID', error: parsed.message });
      return { kind: 'recovery-invalid' };
    }
    return { kind: 'ignored' };
  }

  if (parsed.isRecovery) dispatchRecovery({ type: 'RECOVERY_URL_SEEN' });
  let data: Awaited<
    ReturnType<typeof supabase.auth.setSession>
  >['data'];
  let error: Awaited<
    ReturnType<typeof supabase.auth.setSession>
  >['error'];
  try {
    ({ data, error } =
      parsed.kind === 'tokens'
        ? await supabase.auth.setSession({
            access_token: parsed.accessToken,
            refresh_token: parsed.refreshToken,
          })
        : await supabase.auth.exchangeCodeForSession(parsed.code));
  } catch (e) {
    // Penukaran token melempar (jaringan putus dsb.), bukan
    // mengembalikan error: status pending tidak boleh menggantung
    // selamanya di layar reset.
    if (parsed.isRecovery) {
      dispatchRecovery({
        type: 'RECOVERY_INVALID',
        error:
          e instanceof Error
            ? e.message
            : 'This reset link could not be verified. Request a fresh one from Login.',
      });
      return { kind: 'recovery-invalid' };
    }
    return { kind: 'ignored' };
  }

  if (error || !data.session) {
    if (parsed.isRecovery) {
      dispatchRecovery({
        type: 'RECOVERY_INVALID',
        error:
          error?.message ??
          'This reset link is invalid or has expired. Request a fresh one from Login.',
      });
      return { kind: 'recovery-invalid' };
    }
    return { kind: 'ignored' };
  }
  if (parsed.isRecovery) {
    dispatchRecovery({
      type: 'RECOVERY_OK',
      userId: data.session.user.id,
    });
    return { kind: 'recovery-ok' };
  }
  dispatchRecovery({ type: 'SIGNED_IN_NORMAL' });
  return { kind: 'session-ok' };
}

// Sesudah token ditukar, bersihkan dari URL web supaya refresh
// tidak menukar ulang token yang sudah terpakai dan token tidak
// tertinggal di riwayat browser.
function stripAuthParamsFromWebUrl() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    window.history.replaceState(null, '', window.location.pathname);
  } catch {
    // Abaikan: URL kotor bukan alasan menggagalkan login/reset.
  }
}

function RootNavigator() {
  const { dark } = useTheme();
  const router = useRouter();
  const segments = useSegments();
  // null = sesi belum diketahui. Selama null, yang tampil splash,
  // bukan stack terproteksi yang berkedip sebelum redirect login.
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const handledUrl = useRef<string | null>(null);
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;
  // Pernah benar-benar mampir di route reset: meninggalkan route
  // itu sesudahnya berarti alur recovery selesai/dibatalkan.
  const visitedReset = useRef(false);
  const lastGuardRedirect = useRef<string | null>(null);
  // Meninggalkan reset saat sesi recovery masih aktif: signOut
  // berjalan async, dan selama itu guard TIDAK boleh memindahkan
  // user ke Dashboard (sesi recovery bukan sesi login biasa) dan
  // layar terproteksi tidak boleh mount. Pending ini dipasang
  // saat render (di bawah), sebelum commit, supaya Dashboard
  // tidak sempat mount satu frame pun; dibersihkan sesudah
  // signOut selesai.
  const [leavingRecovery, setLeavingRecovery] = useState(false);
  // Status recovery harus reaktif: login sukses membersihkan
  // marker SESUDAH event SIGNED_IN dinilai guard. Tanpa
  // langganan ini guard tidak menilai ulang dan user nyangkut
  // diam di Login walau sesi sudah aktif (bug v18).
  const [recoveryStatus, setRecoveryStatus] = useState(
    () => getRecoveryState().status
  );
  useEffect(
    () => subscribeRecovery((next) => setRecoveryStatus(next.status)),
    []
  );
  const [prevFirst, setPrevFirst] = useState<string | undefined>(undefined);
  const firstSegment = segments[0] as string | undefined;
  if (firstSegment !== prevFirst) {
    setPrevFirst(firstSegment);
    if (prevFirst === 'reset-password' && hasSession) {
      const status = getRecoveryState().status;
      if (status === 'recovering' || status === 'pending') {
        setLeavingRecovery(true);
      }
    }
  }

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!active) return;
        // Error baca sesi diperlakukan sebagai tidak ada sesi,
        // bukan dibiarkan menggantung di splash selamanya.
        setHasSession(error ? false : !!data.session);
      })
      .catch(() => {
        if (active) setHasSession(false);
      });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        dispatchRecovery({
          type: 'PASSWORD_RECOVERY',
          userId: session?.user?.id ?? null,
        });
        setHasSession(true);
        router.replace('/reset-password');
        return;
      }
      if (event === 'SIGNED_OUT') {
        dispatchRecovery({ type: 'SIGNED_OUT' });
      } else if (event === 'SIGNED_IN') {
        // Login normal membersihkan marker recovery yang tertinggal
        // (mis. habis membuka link kedaluwarsa lalu login biasa:
        // tidak boleh nyangkut di Login). SIGNED_IN dari penukaran
        // token recovery sendiri tidak membersihkan: saat itu
        // statusnya pending/recovering dan route menuju reset.
        const first = segmentsRef.current[0] as string | undefined;
        const recovery = getRecoveryState();
        const recoveryInFlight =
          recovery.status === 'pending' ||
          (recovery.status === 'recovering' && first === 'reset-password');
        if (!recoveryInFlight) {
          dispatchRecovery({ type: 'SIGNED_IN_NORMAL' });
        }
      }
      setHasSession(!!session);
    });

    const openUrl = async (url: string | null) => {
      if (!url || handledUrl.current === url) return;
      const parsed = parseAuthUrl(url);
      if (parsed.kind === 'none') return;
      handledUrl.current = url;
      const outcome = await handleAuthUrl(url);
      if (outcome.kind !== 'ignored') stripAuthParamsFromWebUrl();
      const first = segmentsRef.current[0] as string | undefined;
      if (
        (outcome.kind === 'recovery-ok' ||
          outcome.kind === 'recovery-invalid') &&
        first !== 'reset-password'
      ) {
        router.replace('/reset-password');
      }
    };
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') openUrl(window.location.href);
    } else {
      Linking.getInitialURL().then(openUrl);
      const linkSub = Linking.addEventListener('url', ({ url }) =>
        openUrl(url)
      );
      return () => {
        active = false;
        subscription.unsubscribe();
        linkSub.remove();
      };
    }
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    const first = segments[0] as string | undefined;
    if (first === 'reset-password') {
      visitedReset.current = true;
    } else if (visitedReset.current) {
      // Keluar dari route reset (ke Login, Dashboard, mana pun):
      // marker recovery tidak boleh ikut dan mengunci login
      // berikutnya. Link recovery baru memasangnya lagi.
      visitedReset.current = false;
      const wasRecovering =
        getRecoveryState().status === 'recovering' ||
        getRecoveryState().status === 'pending';
      dispatchRecovery({ type: 'LEFT_RESET_ROUTE' });
      if (wasRecovering && hasSession) {
        // Reset ditinggalkan sebelum selesai: sesi recovery hanya
        // untuk mengganti password, jadi diakhiri di sini. Tanpa
        // ini user terpental ke Dashboard dari Login karena sesi
        // recovery-nya masih aktif. (Reset yang selesai sudah
        // membersihkan marker + signOut sendiri, tidak kena ini.)
        // Pending (leavingRecovery) menahan guard + layar
        // terproteksi sampai signOut ini selesai; scope local
        // supaya sesi di perangkat ini pasti berakhir walau
        // jaringan bermasalah.
        supabase.auth
          .signOut({ scope: 'local' })
          .then(({ error }) => {
            if (error)
              console.error('Sign out sesi recovery gagal:', error.message);
          })
          .catch((e) => {
            console.error('Sign out sesi recovery gagal:', e);
          })
          .finally(() => setLeavingRecovery(false));
      } else {
        // Tidak ada sesi recovery yang perlu diakhiri (link
        // invalid / sesi sudah berakhir): pending tidak boleh
        // tertinggal mengunci layar.
        setLeavingRecovery(false);
      }
    }

    if (hasSession === null) return;
    // SignOut sesi recovery masih berjalan: jangan redirect ke
    // mana pun dulu. Sesudah selesai, hasSession berubah dan
    // guard menilai ulang dari keadaan yang bersih.
    if (leavingRecovery) return;
    const inAuthArea =
      first === '(tabs)' ||
      first === 'task' ||
      first === 'task-form' ||
      first === 'categories' ||
      first === 'edit-profile' ||
      first === 'settings' ||
      first === 'change-password' ||
      first === 'about';

    if (!hasSession && inAuthArea) {
      // Stack dibersihkan supaya tabs tidak tertinggal di bawah
      // Login dan bisa di-back sesudah logout.
      const key = `login:${first}`;
      if (lastGuardRedirect.current !== key) {
        lastGuardRedirect.current = key;
        resetToLogin(router);
      }
    } else if (
      hasSession &&
      recoveryStatus !== 'recovering' &&
      recoveryStatus !== 'pending' &&
      (first === 'login' || first === 'register')
    ) {
      const key = `dashboard:${first}`;
      if (lastGuardRedirect.current !== key) {
        lastGuardRedirect.current = key;
        router.replace('/(tabs)/dashboard');
      }
    } else {
      lastGuardRedirect.current = null;
    }
  }, [hasSession, segments, router, leavingRecovery, recoveryStatus]);

  const inAuthAreaNow =
    firstSegment === '(tabs)' ||
    firstSegment === 'task' ||
    firstSegment === 'task-form' ||
    firstSegment === 'categories' ||
    firstSegment === 'edit-profile' ||
    firstSegment === 'settings' ||
    firstSegment === 'change-password' ||
    firstSegment === 'about';

  // Layar terproteksi tidak pernah mount tanpa sesi (termasuk
  // sesaat sesudah signOut recovery selesai, sebelum guard
  // memindahkan ke Login) dan tidak mount selama signOut sesi
  // recovery masih berjalan.
  if (
    hasSession === null ||
    (leavingRecovery && inAuthAreaNow) ||
    (!hasSession && inAuthAreaNow)
  ) {
    return (
      <View style={{ flex: 1, backgroundColor: dark ? '#0B1220' : '#EAF2F5' }}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <Image
          source={require('@/assets/figma/bg-splash-expanded.jpg')}
          style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
          resizeMode="cover"
        />
        {!dark ? (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(216,236,244,0.58)',
            }}
          />
        ) : null}
        <View
          style={{
            flex: 1,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
          }}
        >
          <Text
            style={{
              fontFamily: FONT.aladin,
              fontSize: 64,
              color: dark ? '#FFFFFF' : '#14213D',
            }}
          >
            Aruna
          </Text>
          <ActivityIndicator size="large" color="#2DD4BF" />
        </View>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="register" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="task/[id]" />
        <Stack.Screen name="task-form" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="change-password" />
        <Stack.Screen name="about" />
      </Stack>
      {leavingRecovery ? (
        // SignOut sesi recovery masih berjalan di route publik
        // (Login/Splash): tahan interaksi sampai selesai supaya
        // sesi recovery tidak bisa dipakai masuk Dashboard lewat
        // tombol Start/Login di jeda ini.
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
            backgroundColor: dark ? '#0B1220' : '#EAF2F5',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
          }}
        >
          <Text
            style={{
              fontFamily: FONT.aladin,
              fontSize: 64,
              color: dark ? '#FFFFFF' : '#14213D',
            }}
          >
            Aruna
          </Text>
          <ActivityIndicator size="large" color="#2DD4BF" />
        </View>
      ) : null}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ ADLaMDisplay_400Regular, Acme_400Regular, Aladin_400Regular });
  if (!fontsLoaded) {
    // Bukan layar putih kosong: latar malam + spinner selama
    // font dimuat (reload web terasa lambat tanpa ini).
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: '#0B1220',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color="#2DD4BF" />
      </View>
    );
  }
  return (
    <ThemeProvider>
      <RootNavigator />
      <ConfirmHost />
    </ThemeProvider>
  );
}
