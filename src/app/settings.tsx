import { useFocusEffect, useRouter } from 'expo-router';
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
  FONT,
  FigmaBackground,
  FigmaBack,
  FigmaTitle,
  useFigmaScale,
} from '@/components/FigmaKit';
import { ensureProfileWithError } from '@/lib/data';
import { goBackOr, resetToLogin } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import type { Profile } from '@/lib/types';

// Settings persis frame Figma (export manual Raka, 390x844):
// langit berbintang + bulan besar, grup APPEARANCE/ACCOUNT/APPLICATION,
// baris pill gelap, tombol Logout merah.
export default function SettingsScreen() {
  const router = useRouter();
  const { x, y } = useFigmaScale();
  const { dark, setDark } = useTheme();
  const ink = dark ? '#FFFFFF' : '#14213D';
  const sub = dark ? 'rgba(255,255,255,0.75)' : '#4A5A73';
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const generation = useRef(0);

  useFocusEffect(
    useCallback(() => {
      const gen = ++generation.current;
      ensureProfileWithError()
        .then(({ profile: data, error }) => {
          if (gen !== generation.current) return;
          setProfile(data);
          setProfileError(error);
        })
        .catch((e) => {
          if (gen === generation.current) {
            setProfileError(
              e instanceof Error ? e.message : 'Please try again.'
            );
          }
        });
      return () => {
        generation.current++;
      };
    }, [])
  );

  const logoutBusy = useRef(false);
  const confirmLogout = async () => {
    if (logoutBusy.current) return;
    logoutBusy.current = true;
    try {
      const ok = await confirmAction({
        title: 'Log out',
        message: 'Are you sure you want to log out of Aruna?',
        confirmText: 'Logout',
        destructive: true,
      });
      if (!ok) return;
      const { error } = await supabase.auth.signOut();
      if (error) {
        showInfo('Could not log out', error.message);
        return;
      }
      // Stack dibersihkan supaya tabs tidak tertinggal di bawah
      // Login; guard root adalah pengaman kedua, bukan satu-satunya.
      resetToLogin(router);
    } catch (e) {
      showInfo(
        'Could not log out',
        e instanceof Error ? e.message : 'Please try again.'
      );
    } finally {
      logoutBusy.current = false;
    }
  };

  const groupLabel = (text: string, top: number) => (
    <Text
      style={{
        position: 'absolute',
        left: x(47),
        top: y(top),
        fontFamily: FONT.adlam,
        fontSize: x(12),
        letterSpacing: x(1.2),
        color: ink,
      }}
    >
      {text}
    </Text>
  );

  const row = (
    icon: number,
    label: string,
    top: number,
    right: React.ReactNode,
    action?: () => void
  ) => (
    <TouchableOpacity
      key={label}
      onPress={action}
      disabled={!action}
      activeOpacity={0.85}
      style={{
        position: 'absolute',
        left: x(35),
        top: y(top),
        width: x(319),
        height: y(55),
        borderRadius: x(20),
        backgroundColor: dark ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.88)',
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: x(22),
        paddingRight: x(16),
      }}
    >
      <Image
        source={icon}
        style={{
          width: x(22),
          height: x(22),
          tintColor: dark ? undefined : '#4A5A73',
        }}
        resizeMode="contain"
      />
      <Text
        numberOfLines={1}
        style={{
          marginLeft: x(18),
          flexShrink: 0,
          fontFamily: FONT.adlam,
          fontSize: x(16.684),
          color: ink,
        }}
      >
        {label}
      </Text>
      <View style={{ flex: 1, minWidth: x(12) }} />
      {right}
    </TouchableOpacity>
  );

  const chevron = (
    <Image
      source={require('@/assets/figma/settings-icon-chevron.png')}
      style={{
        width: x(35),
        height: x(35),
        tintColor: dark ? undefined : '#4A5A73',
      }}
      resizeMode="contain"
    />
  );

  const valueText = (text: string) => (
    <Text
      style={{
        flexShrink: 1,
        textAlign: 'right',
        fontFamily: FONT.acme,
        fontSize: x(13.5),
        color: sub,
        marginRight: x(4),
      }}
      numberOfLines={1}
      ellipsizeMode="middle"
    >
      {text}
    </Text>
  );

  return (
    <FigmaBackground image={require('@/assets/figma/bg-settings-expanded.jpg')}>
      <ScrollView
        contentContainerStyle={{ height: y(844) }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flex: 1 }}>
          <FigmaBack onPress={() => goBackOr(router, '/(tabs)/profile')} top={92} />
          <FigmaTitle text="Settings" top={88} />

          {groupLabel('APPEARANCE', 148)}
          {row(
            require('@/assets/figma/settings-icon-moon.png'),
            'Dark Mode',
            172,
            <TouchableOpacity
              onPress={() => setDark(!dark)}
              activeOpacity={0.85}
              hitSlop={10}
            >
              <Image
                source={require('@/assets/figma/settings-toggle.png')}
                style={{
                  width: x(58),
                  height: x(21),
                  opacity: dark ? 1 : 0.55,
                  transform: [{ scaleX: dark ? 1 : -1 }],
                }}
                resizeMode="contain"
              />
            </TouchableOpacity>
          )}
          {row(
            require('@/assets/figma/settings-icon-theme.png'),
            'App Theme',
            237,
            <>
              {valueText(dark ? 'Dark' : 'Light')}
              {chevron}
            </>,
            () => setDark(!dark)
          )}

          {groupLabel('ACCOUNT', 318)}
          {row(
            require('@/assets/figma/settings-icon-key.png'),
            'Change Password',
            342,
            chevron,
            () => router.push('/change-password')
          )}
          {row(
            require('@/assets/figma/settings-icon-email.png'),
            'E-Mail',
            407,
            valueText(profile?.email ?? profileError ?? '')
          )}

          {groupLabel('APPLICATION', 488)}
          {row(
            require('@/assets/figma/settings-icon-about.png'),
            'About Aruna',
            512,
            chevron,
            () => router.push('/about')
          )}
          {row(
            require('@/assets/figma/settings-icon-version.png'),
            'Version',
            577,
            valueText('1.0.0')
          )}

          {/* Logout pill merah gradasi 268x57 */}
          <TouchableOpacity
            onPress={confirmLogout}
            activeOpacity={0.85}
            style={{
              position: 'absolute',
              left: x(61),
              top: y(692),
              width: x(268),
              height: y(57),
            }}
          >
            <Svg width={x(268)} height={y(57)} style={{ position: 'absolute' }}>
              <Defs>
                <LinearGradient id="logoutGrad" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#F78585" />
                  <Stop offset="1" stopColor="#FF5555" />
                </LinearGradient>
              </Defs>
              <Rect
                x={0}
                y={0}
                width={x(268)}
                height={y(57)}
                rx={x(28.5)}
                fill="url(#logoutGrad)"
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
              Logout
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </FigmaBackground>
  );
}
