import { useRouter } from 'expo-router';
import { showInfo } from '@/components/ConfirmDialog';
import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AuthField,
  FONT,
  FigmaBackground,
  GradientButton,
  GradientLine,
  useFieldRise,
  useFigmaScale,
} from '@/components';
import { resetToLogin } from '@/lib/navigation';
import {
  dispatchRecovery,
  getRecoveryState,
  subscribeRecovery,
  type RecoveryState,
} from '@/lib/recovery';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

// Layar tujuan link "Forgot password". Form HANYA terbuka untuk
// sesi recovery sungguhan (marker dari root layout sesudah token
// link e-mail berhasil ditukar). Sesi login biasa tidak cukup:
// membuka route ini saat sudah login tidak boleh jadi jalan
// mengganti password tanpa password lama.
export default function ResetPasswordScreen() {
  const router = useRouter();
  const { x, y } = useFigmaScale();
  const { dark } = useTheme();
  const { scrollRef, focusField: scrollToField, blurField, contentHeight } =
    useFieldRise();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [recovery, setRecovery] = useState<RecoveryState>(getRecoveryState);
  // Root layout menukar token URL secara async sesudah layar ini
  // mount; beri tenggat sebelum menyatakan link tidak valid,
  // supaya form tidak berkedip "expired" lalu muncul.
  const [graceOver, setGraceOver] = useState(false);
  // Penukaran token yang menggantung (jaringan) tidak boleh
  // menahan layar di "Checking..." selamanya: sesudah tenggat
  // ini link dinyatakan tidak bisa diverifikasi (form tetap
  // muncul sendiri kalau penukarannya akhirnya berhasil).
  const [pendingOver, setPendingOver] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    const unsubscribe = subscribeRecovery(setRecovery);
    const timer = setTimeout(() => setGraceOver(true), 1500);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        // Sesi berakhir di tengah pengisian: form dibersihkan,
        // password yang sudah diketik tidak tertinggal di layar.
        setPassword('');
        setConfirmPassword('');
        setErrors({});
      }
    });
    return () => {
      unsubscribe();
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  // Marker recovering tapi sesinya sudah tidak ada (kedaluwarsa /
  // sign out di tab lain) = link tidak bisa dipakai lagi.
  const [sessionChecked, setSessionChecked] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  useEffect(() => {
    if (recovery.status !== 'recovering') return;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      const session = error ? null : data.session;
      setHasSession(
        !!session &&
          (!recovery.userId || session.user.id === recovery.userId)
      );
      setSessionChecked(true);
    });
    return () => {
      active = false;
    };
  }, [recovery.status, recovery.userId]);

  useEffect(() => {
    if (recovery.status !== 'pending') return;
    setPendingOver(false);
    const timer = setTimeout(() => setPendingOver(true), 10000);
    return () => clearTimeout(timer);
  }, [recovery.status]);

  const checking =
    (recovery.status === 'pending' && !pendingOver) ||
    (recovery.status === 'none' && !graceOver) ||
    (recovery.status === 'recovering' && !sessionChecked);
  const hasRecovery =
    recovery.status === 'recovering' && sessionChecked && hasSession;
  const linkInvalid = !checking && !hasRecovery;

  const handleSave = async () => {
    if (savingRef.current) return;
    const next: Record<string, string> = {};
    if (!password) next.password = 'New password is required';
    else if (password.length < 6)
      next.password = 'Password must be at least 6 characters';
    if (confirmPassword !== password)
      next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    // Kunci SEBELUM await pertama: tap ganda selama cek sesi
    // tidak boleh menjalankan dua reset bersamaan.
    savingRef.current = true;
    setSaving(true);
    try {
      // Cek ulang tepat sebelum menulis: marker + sesi harus masih
      // sesi recovery yang sama, bukan sesi login biasa.
      const current = getRecoveryState();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (
        current.status !== 'recovering' ||
        !session ||
        (current.userId && session.user.id !== current.userId)
      ) {
        showInfo(
          'Reset link no longer valid',
          'Open the newest reset link from your inbox, or request a fresh one from Login.'
        );
        return;
      }
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        showInfo('Could not reset password', error.message);
        return;
      }
      dispatchRecovery({ type: 'RESET_DONE' });
      setPassword('');
      setConfirmPassword('');
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) {
        await showInfo(
          'Password updated',
          'Your new password is active. You are still signed in on this device.'
        );
        router.replace('/(tabs)/dashboard');
        return;
      }
      await showInfo(
        'Password updated',
        'Log in with your new password to continue your climb.'
      );
      resetToLogin(router);
    } catch (e) {
      showInfo(
        'Could not reset password',
        e instanceof Error ? e.message : 'Please try again.'
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <FigmaBackground image={require('@/assets/figma/bg-auth-expanded.jpg')}>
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
            <GradientLine text="New" fontSize={33.367} to="#E9FF7B" left={35} top={212} width={220} />
            <GradientLine text="PASSWORD" fontSize={33.367} to="#7BFFE0" left={35} top={246} width={300} />
            <Text
              style={{
                position: 'absolute',
                left: x(35),
                top: y(292),
                fontFamily: FONT.adlam,
                fontSize: x(12.928),
                color: dark ? '#FFFFFF' : '#14213D',
              }}
            >
              {linkInvalid
                ? 'This reset link has expired'
                : checking
                  ? 'Checking your reset link...'
                  : 'Choose a new password'}
            </Text>

            {linkInvalid ? (
              <View
                style={{
                  position: 'absolute',
                  left: x(35),
                  right: x(35),
                  top: y(450),
                  borderRadius: x(20),
                  backgroundColor: dark
                    ? 'rgba(0,0,0,0.4)'
                    : 'rgba(255,255,255,0.88)',
                  paddingHorizontal: x(22),
                  paddingVertical: y(20),
                  gap: y(10),
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.acme,
                    fontSize: x(13.5),
                    lineHeight: y(19),
                    color: dark ? '#FFFFFF' : '#14213D',
                  }}
                >
                  {recovery.error ??
                    (recovery.status === 'pending' && pendingOver
                      ? 'Verifying this link is taking too long. Check your connection, then open the newest reset link from your inbox, or go back to Login and tap Forgot password to send a fresh one.'
                      : 'Open the newest reset link from your inbox, or go back to Login and tap Forgot password to send a fresh one.')}
                </Text>
                <TouchableOpacity
                  onPress={() => resetToLogin(router)}
                  hitSlop={8}
                >
                  <Text
                    style={{
                      fontFamily: FONT.adlam,
                      fontSize: x(14),
                      color: dark ? '#00FFDD' : '#0F766E',
                      textDecorationLine: 'underline',
                    }}
                  >
                    Back to Login
                  </Text>
                </TouchableOpacity>
              </View>
            ) : checking ? (
              <View
                style={{
                  position: 'absolute',
                  left: x(35),
                  top: y(450),
                  gap: y(14),
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.acme,
                    fontSize: x(13.5),
                    color: dark ? '#FFFFFF' : '#14213D',
                  }}
                >
                  One moment while we verify this link...
                </Text>
                <TouchableOpacity
                  onPress={() => resetToLogin(router)}
                  hitSlop={8}
                >
                  <Text
                    style={{
                      fontFamily: FONT.adlam,
                      fontSize: x(14),
                      color: dark ? '#00FFDD' : '#0F766E',
                      textDecorationLine: 'underline',
                    }}
                  >
                    Back to Login
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <AuthField
                  label="New Password"
                  icon={require('@/assets/figma/icon-key.png')}
                  top={450}
                  onFocus={() => scrollToField(450)}
                  onBlur={() => blurField(450)}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="At least 6 characters"
                  secureTextEntry
                  error={errors.password}
                />
                <AuthField
                  label="Confirm Password"
                  icon={require('@/assets/figma/icon-lock.png')}
                  top={523}
                  onFocus={() => scrollToField(523)}
                  onBlur={() => blurField(523)}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Repeat your new password"
                  secureTextEntry
                  error={errors.confirmPassword}
                />
                <GradientButton
                  text={saving ? 'Saving...' : 'Reset Password'}
                  top={707}
                  onPress={handleSave}
                  disabled={saving || !hasRecovery}
                />
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </FigmaBackground>
  );
}
