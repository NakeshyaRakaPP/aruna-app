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
import {
  friendlyAuthError,
  validateRegister,
  withAuthTimeout,
} from '@/lib/authForm';
import { dispatchRecovery } from '@/lib/recovery';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

// Register persis frame Figma: background sama dengan Login,
// empat field kaca (Username, E-mail, Password, Confirm Password)
export default function RegisterScreen() {
  const router = useRouter();
  const { dark } = useTheme();
  const { x, y } = useFigmaScale();
  const { scrollRef, focusField: scrollToField, blurField, contentHeight } =
    useFieldRise();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const busyRef = useRef(false);
  // Error per-field dibersihkan saat field itu diubah; tidak ada
  // e-mail yang terbawa dari Login (register selalu mulai kosong).
  const change = (
    field: 'name' | 'email' | 'password' | 'confirmPassword',
    setter: (v: string) => void
  ) => (value: string) => {
    setter(value);
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setFormError(null);
  };

  const handleRegister = async () => {
    if (busyRef.current) return;
    const next = validateRegister({ name, email, password, confirmPassword });
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFormError('Check the highlighted fields, then tap Register again.');
      return;
    }
    busyRef.current = true;
    setLoading(true);
    setFormError(null);
    try {
      const { data, error } = await withAuthTimeout(
        supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { name: name.trim() } },
        })
      );
      if (error) {
        setFormError(friendlyAuthError(error.message));
        return;
      }
      dispatchRecovery({ type: 'LOGIN_SUCCESS' });

      // Kalau session langsung aktif (confirm e-mail mati), buat profil sekarang.
      // Kalau harus konfirmasi e-mail dulu, profil dibuat saat login pertama.
      if (data.session && data.user) {
        const { error: profileError } = await supabase
          .from('profiles')
          .upsert({
            id: data.user.id,
            name: name.trim(),
            email: email.trim(),
          });
        if (profileError) {
          // Akunnya sudah jadi; profil dicoba lagi otomatis saat
          // Dashboard dimuat, tapi kegagalannya tidak ditelan.
          showInfo(
            'Account created, profile pending',
            `Your profile could not be saved yet: ${profileError.message}`
          );
        }
        router.replace('/(tabs)/dashboard');
      } else {
        await showInfo(
          'Almost there',
          'Check your inbox to confirm your e-mail, then log in.'
        );
        router.replace('/login');
      }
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
            <GradientLine text="Begin your" fontSize={33.367} to="#E9FF7B" left={35} top={212} width={240} />
            <GradientLine text="JOURNEY!" fontSize={33.367} to="#7BFFE0" left={35} top={246} width={240} />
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
              Your summit starts here
            </Text>

            <AuthField
              label="Username"
              icon={require('@/assets/figma/icon-person.png')}
              top={405}
              onFocus={() => scrollToField(405)}
              onBlur={() => blurField(405)}
              value={name}
              onChangeText={change('name', setName)}
              placeholder="Your name"
              error={errors.name}
            />
            <AuthField
              label="E-mail"
              icon={require('@/assets/figma/icon-email.png')}
              top={478}
              onFocus={() => scrollToField(478)}
              onBlur={() => blurField(478)}
              value={email}
              onChangeText={change('email', setEmail)}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              error={errors.email}
            />
            <AuthField
              label="Password"
              icon={require('@/assets/figma/icon-key.png')}
              top={551}
              onFocus={() => scrollToField(551)}
              onBlur={() => blurField(551)}
              value={password}
              onChangeText={change('password', setPassword)}
              placeholder="At least 6 characters"
              secureTextEntry
              error={errors.password}
            />
            <AuthField
              label="Confirm Password"
              icon={require('@/assets/figma/icon-lock.png')}
              top={624}
              onFocus={() => scrollToField(624)}
              onBlur={() => blurField(624)}
              value={confirmPassword}
              onChangeText={change('confirmPassword', setConfirmPassword)}
              placeholder="Repeat your password"
              secureTextEntry
              error={errors.confirmPassword}
            />

            {formError ? (
              <View
                style={{
                  position: 'absolute',
                  left: x(35),
                  right: x(35),
                  top: y(682),
                  borderRadius: x(16),
                  backgroundColor: 'rgba(229,72,77,0.92)',
                  paddingHorizontal: x(16),
                  paddingVertical: y(8),
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.acme,
                    fontSize: x(12.5),
                    color: '#FFFFFF',
                    textAlign: 'center',
                  }}
                >
                  {formError}
                </Text>
              </View>
            ) : null}

            <GradientButton
              text={loading ? 'Creating account...' : 'Register'}
              top={710}
              onPress={handleRegister}
              disabled={loading}
            />

            <View
              style={{
                position: 'absolute',
                top: y(780),
                left: 0,
                right: 0,
                flexDirection: 'row',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: FONT.adlam, fontSize: x(12), color: dark ? '#FFFFFF' : '#14213D' }}>
                Already have account?{' '}
              </Text>
              <TouchableOpacity onPress={() => router.replace('/login')} hitSlop={8}>
                <Text
                  style={{
                    fontFamily: FONT.adlam,
                    fontSize: x(12),
                    color: dark ? '#00FFDD' : '#0F766E',
                    textDecorationLine: 'underline',
                  }}
                >
                  Login
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </FigmaBackground>
  );
}
