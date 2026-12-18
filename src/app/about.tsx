import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenBackground } from '@/components';
import { palette } from '@/constants/colors';
import { goBackOr } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';

export default function AboutScreen() {
  const router = useRouter();
  const { colors, dark } = useTheme();

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <View style={styles.content}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => goBackOr(router, '/settings')} hitSlop={12}>
              <Ionicons name="chevron-back" size={28} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              About Aruna
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.hero}>
            <Image
              source={require('@/assets/images/portal.png')}
              style={styles.portal}
              resizeMode="contain"
            />
            <Text style={[styles.wordmark, !dark && { color: '#B45309' }]}>Aruna</Text>
            <Text style={[styles.tagline, { color: colors.muted }]}>
              small steps, every day
            </Text>
          </View>

          <Text style={[styles.body, { color: colors.text }]}>
            Aruna is a task management app that turns your daily tasks into a
            climb toward the summit. Plan your steps, watch the moon phases of
            your progress, and celebrate your Summit Day — the day you complete
            the most tasks.
          </Text>
          <Text style={[styles.body, { color: colors.muted }]}>
            Built with React Native, Expo and Supabase for the Mobile
            Programming course.
          </Text>

          <View
            style={[
              styles.versionRow,
              { backgroundColor: colors.cardSoft, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.versionLabel, { color: colors.text }]}>
              Version
            </Text>
            <Text style={{ color: dark ? palette.teal : '#0F766E', fontWeight: '800' }}>1.0.0</Text>
          </View>
        </View>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  headerTitle: { fontFamily: 'ADLaMDisplay_400Regular',  fontSize: 24, fontWeight: '800' },
  headerSpacer: { width: 28 },
  hero: { alignItems: 'center', marginTop: 36, marginBottom: 30 },
  portal: { width: 120, height: 126 },
  wordmark: {
    fontFamily: 'ADLaMDisplay_400Regular',
    fontSize: 48,
    fontWeight: '700',
    color: palette.goldSoft,
    marginTop: 10,
  },
  tagline: { fontSize: 14, marginTop: 2 },
  body: { fontSize: 15.5, lineHeight: 24, marginBottom: 14 },
  versionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginTop: 16,
  },
  versionLabel: { fontSize: 15, fontWeight: '600' },
});
