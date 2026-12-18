import React from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';
import { useTheme } from '@/lib/theme';

const STARS: { top: number; left: number; size: number; opacity: number }[] = [
  { top: 40, left: 30, size: 2.5, opacity: 0.9 },
  { top: 80, left: 120, size: 2, opacity: 0.6 },
  { top: 55, left: 250, size: 3, opacity: 0.8 },
  { top: 130, left: 320, size: 2, opacity: 0.7 },
  { top: 170, left: 60, size: 2, opacity: 0.5 },
  { top: 110, left: 200, size: 1.8, opacity: 0.6 },
  { top: 210, left: 300, size: 2.2, opacity: 0.5 },
  { top: 260, left: 40, size: 1.8, opacity: 0.45 },
  { top: 300, left: 180, size: 2, opacity: 0.4 },
  { top: 90, left: 350, size: 2.4, opacity: 0.75 },
];

// Latar layar fungsional: navy bersih + bintang halus (tanpa lanskap penuh).
// Kalau `image` diberikan, jadi hero bergambar dengan overlay gelap.
export default function ScreenBackground({
  image,
  children,
}: {
  image?: number;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();

  if (image) {
    return (
      <ImageBackground source={image} style={styles.flex} resizeMode="cover">
        <View style={[styles.flex, styles.overlay]}>{children}</View>
      </ImageBackground>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: colors.bg }]}>
      {colors.dark
        ? STARS.map((star, i) => (
            <View
              key={i}
              style={[
                styles.star,
                {
                  top: star.top,
                  left: star.left,
                  width: star.size,
                  height: star.size,
                  opacity: star.opacity,
                },
              ]}
            />
          ))
        : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { backgroundColor: 'rgba(7,13,28,0.16)' },
  star: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
});
