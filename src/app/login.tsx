import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { showInfo } from '@/components/ConfirmDialog';
import React, { useRef, useState } from 'react';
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
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  friendlyAuthError,
  isReservedEmail,
  validateForgotEmail,
  validateLogin,
  withAuthTimeout,
} from '@/lib/authForm';
import { dispatchRecovery } from '@/lib/recovery';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

const LAST_EMAIL_KEY = 'aruna-last-email';

// Login persis frame Figma: rumah di tebing + bulan sabit,
// heading gradasi, field kaca, tombol gradasi cyan
export default function LoginScreen() {
  const router = useRouter();
  const { dark } = useTheme();
  const { x, y } = useFigmaScale();
  const { scrollRef, focusField: scrollToField, blurField, contentHeight } =
    useFieldRise();
  const [email, setEmail] = useState('');

  // E-mail terakhir dipulihkan supaya field tidak kosong lagi
  // sesudah modal password salah / layar ter-remount.
  React.useEffect(() => {
    AsyncStorage.getItem(LAST_EMAIL_KEY).then((saved) => {
      if (saved) setEmail((current) => current || saved);
    });
  }, []);

  // E-mail terakhir hanya disimpan sesudah login BERHASIL.
  // Menyimpan tiap ketikan membuat alamat salah/invalid ikut
  // terbawa dan bocor ke layar lain.
  const changeEmail = (value: string) => {
    setEmail(value);
    setErrors((prev) => ({ ...prev, email: undefined }));
    setFormError(null);
  };
  const changePassword = (value: string) => {
    setPassword(value);
    setErrors((prev) => ({ ...prev, password: undefined }));
    setFormError(null);
  };
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  const busyRef = useRef(false);
  const handleLogin = async () => {
    if (busyRef.current) return;
    const next = validateLogin(email, password);
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError('Check the highlighted fields, then tap Login again.');
      return;
    }
    busyRef.current = true;
    setLoading(true);
    setFormError(null);
    try {
      const { error } = await withAuthTimeout(
        supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
      );
      if (error) {
        // Error inline selalu terlihat; modal saja bisa hilang
        // di belakang antrean dialog dan terasa seperti diam.
        setFormError(friendlyAuthError(error.message));
        return;
      }
      AsyncStorage.setItem(LAST_EMAIL_KEY, email.trim());
      dispatchRecovery({ type: 'LOGIN_SUCCESS' });
      // Navigasi eksplisit dari sini juga (guard root pengaman
      // kedua): sukses tidak boleh bergantung pada satu effect.
      router.replace('/(tabs)/dashboard');
    } catch (e) {
      setFormError(
        friendlyAuthError(
          e instanceof Error ? e.message : 'Please try again.'
        )
      );
    } finally {
      busyRef.current = false;
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const target = email.trim();
    const forgotError = validateForgotEmail(target);
    if (forgotError) {
      setErrors((prev) => ({ ...prev, email: forgotError }));
      setFormError(forgotError);
      return;
    }
    if (isReservedEmail(target)) {
      showInfo(
        'Use a real e-mail address',
        `${target} is a sample address, so a reset link cannot be delivered there. Fill in the real e-mail you registered with, then tap Forgot password again.`
      );
      return;
    }
    setSendingReset(true);
    // Link di e-mail harus kembali ke layar reset-password app ini:
    // web ke origin yang sedang dipakai, native ke deep link scheme
    // aruna:// dari app.json. Keduanya perlu didaftarkan juga di
    // Supabase Auth -> URL Configuration (lihat PETUNJUK).
    const redirectTo =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}/reset-password`
        : Linking.createURL('/reset-password');
    let error: { message: string } | null = null;
    try {
      ({ error } = await withAuthTimeout(
        supabase.auth.resetPasswordForEmail(target, { redirectTo })
      ));
    } catch (e) {
      error = {
        message: e instanceof Error ? e.message : 'Please try again.',
      };
    } finally {
      setSendingReset(false);
    }
    if (error) {
      showInfo(
        'Could not send reset e-mail',
        /invalid/i.test(error.message)
          ? `The reset link could not be sent to ${target}. Check the address, or use the real e-mail you registered with.`
          : error.message
      );
    } else {
      showInfo(
        'Check your inbox',
        'We sent a password reset link to ' + target
      );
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
            <GradientLine text="Welcome" fontSize={33.367} to="#E9FF7B" left={35} top={212} width={220} />
            <GradientLine text="BACK!" fontSize={33.367} to="#7BFFE0" left={35} top={246} width={220} />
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
              Your summit is waiting
            </Text>

            <AuthField
              label="E-mail"
              icon={require('@/assets/figma/icon-email.png')}
              top={450}
              onFocus={() => scrollToField(450)}
              onBlur={() => blurField(450)}
              value={email}
              onChangeText={changeEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              error={errors.email}
            />
            <AuthField
              label="Password"
              icon={require('@/assets/figma/icon-lock.png')}
              top={523}
              onFocus={() => scrollToField(523)}
              onBlur={() => blurField(523)}
              value={password}
              onChangeText={changePassword}
              placeholder="Your password"
              secureTextEntry
              error={errors.password}
            />

            <TouchableOpacity
              onPress={handleForgotPassword}
              disabled={sendingReset}
              activeOpacity={0.8}
              hitSlop={8}
              style={{
                position: 'absolute',
                right: x(35),
                top: y(584),
                borderRadius: x(999),
                backgroundColor: dark
                  ? 'rgba(2,10,20,0.55)'
                  : 'rgba(255,255,255,0.85)',
                paddingHorizontal: x(14),
                paddingVertical: y(6),
                opacity: sendingReset ? 0.6 : 1,
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.adlam,
                  fontSize: x(12.168),
                  color: dark ? '#00FFDD' : '#0F766E',
                  textDecorationLine: 'underline',
                }}
              >
                {sendingReset ? 'Sending...' : 'Forgot password?'}
              </Text>
            </TouchableOpacity>

            {formError ? (
              <View
                style={{
                  position: 'absolute',
                  left: x(35),
                  right: x(35),
                  top: y(640),
                  borderRadius: x(16),
                  backgroundColor: 'rgba(229,72,77,0.92)',
                  paddingHorizontal: x(16),
                  paddingVertical: y(10),
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.acme,
                    fontSize: x(13),
                    color: '#FFFFFF',
                    textAlign: 'center',
                  }}
                >
                  {formError}
                </Text>
              </View>
            ) : null}

            <GradientButton
              text={loading ? 'Logging in...' : 'Login'}
              top={707}
              onPress={handleLogin}
              disabled={loading}
            />

            <View
              style={{
                position: 'absolute',
                top: y(777),
                left: 0,
                right: 0,
                flexDirection: 'row',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: FONT.adlam, fontSize: x(12), color: dark ? '#FFFFFF' : '#14213D' }}>
                New here?{' '}
              </Text>
              <TouchableOpacity onPress={() => router.replace('/register')} hitSlop={8}>
                <Text
                  style={{
                    fontFamily: FONT.adlam,
                    fontSize: x(12),
                    color: dark ? '#00FFDD' : '#0F766E',
                    textDecorationLine: 'underline',
                  }}
                >
                  Create account
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </FigmaBackground>
  );
}
