import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, Text, TouchableOpacity, View } from 'react-native';
import {
  FONT,
  FigmaBackground,
  GradientLine,
  useFigmaScale,
} from '@/components';
import { clearRecovery } from '@/lib/recovery';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

// Splash persis frame Figma: background gunung malam + rusa, wordmark
// Aladin gradasi putih -> #7bffe0, blob teal "Start! the Journey"
export default function SplashScreen() {
  const router = useRouter();
  const { dark } = useTheme();
  const { x, y } = useFigmaScale();
  const [checking, setChecking] = useState(false);

  const startJourney = async () => {
    setChecking(true);
    try {
      const {
        data: { session },
        error,
      } = await supabase.auth.getSession();
      if (session && !error) {
        // Masuk Dashboard lewat Splash = sesi biasa, bukan alur
        // reset; marker recovery basi tidak boleh ikut.
        clearRecovery();
        router.replace('/(tabs)/dashboard');
      } else {
        router.replace('/login');
      }
    } catch {
      router.replace('/login');
    } finally {
      setChecking(false);
    }
  };

  return (
    <FigmaBackground image={require('@/assets/figma/bg-splash-expanded.jpg')}>
      <View style={{ flex: 1 }}>
        <GradientLine
          text="A"
          fontSize={120.057}
          to="#7BFFE0"
          left={79}
          top={123}
          fontFamily={FONT.aladin}
          width={90}
        />
        <GradientLine
          text="runa"
          fontSize={95.556}
          to="#7BFFE0"
          left={148}
          top={123}
          fontFamily={FONT.aladin}
          width={190}
        />
        <Text
          style={{
            position: 'absolute',
            left: x(158),
            top: y(215),
            fontFamily: FONT.adlam,
            fontSize: x(12.928),
            color: dark ? '#FFFFFF' : '#14213D',
          }}
        >
          small steps, every day
        </Text>

        <TouchableOpacity
          onPress={startJourney}
          disabled={checking}
          activeOpacity={0.9}
          style={{
            // Di-anchor ke bawah layar (blob Figma bleed 40px keluar frame):
            // di viewport pendek CTA tetap utuh terlihat, tidak jatuh fold.
            position: 'absolute',
            left: x(129.5),
            bottom: -x(40.667),
            width: x(282),
            height: x(245.167),
          }}
        >
          <Image
            source={require('@/assets/figma/splash-blob.png')}
            style={{ width: x(282), height: x(245.167) }}
            resizeMode="contain"
          />
          <View
            style={{
              position: 'absolute',
              right: x(28),
              top: x(128.5),
              alignItems: 'flex-end',
            }}
          >
            <Text
              style={{
                fontFamily: FONT.adlam,
                fontSize: x(24.38),
                lineHeight: x(26.14),
                color: '#FFFFFF',
              }}
            >
              Start!
            </Text>
            <Text
              style={{
                fontFamily: FONT.adlam,
                fontSize: x(21.383),
                lineHeight: x(22.92),
                color: '#FFFFFF',
              }}
            >
              {checking ? 'Opening...' : 'the Journey'}
            </Text>
          </View>
        </TouchableOpacity>
      </View>
    </FigmaBackground>
  );
}
