import { decode } from 'base64-arraybuffer';
import { showInfo } from '@/components/ConfirmDialog';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ErrorState, LoadingUi } from '@/components';
import { FONT, FigmaBackground, useFigmaScale } from '@/components/FigmaKit';
import { fetchTasks, prepareUser, uploadAvatar } from '@/lib/data';
import { useTheme } from '@/lib/theme';
import type { Profile, Task } from '@/lib/types';

// Profile persis frame Figma (export manual Raka, 390x844):
// background danau/bulan fixed, avatar frame cincin + pinus + badge
// bulan sabit, badge kamera, nama + email, dua baris menu pill gelap.
export default function ProfileScreen() {
  const router = useRouter();
  const { dark } = useTheme();
  const { x, y, windowHeight } = useFigmaScale();
  const ink = dark ? '#FFFFFF' : '#14213D';
  const sub = dark ? 'rgba(255,255,255,0.85)' : '#4A5A73';
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [uploading, setUploading] = useState(false);
  const generation = useRef(0);

  const load = useCallback(async (): Promise<string | null> => {
    const gen = ++generation.current;
    setRetrying(true);
    try {
      const [prepared, result] = await Promise.all([
        prepareUser(),
        fetchTasks(),
      ]);
      if (gen !== generation.current) return null;
      // Muat ulang gagal: profil/statistik lama tetap tampil.
      setProfile((prev) => prepared.profile ?? prev);
      setTasks((prev) =>
        result.error && prev.length > 0 ? prev : result.data
      );
      const error = result.error ?? prepared.error;
      setLoadError(error);
      return error;
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Please try again.';
      if (gen === generation.current) setLoadError(message);
      return message;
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

  const pickAvatar = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showInfo(
        'Permission needed',
        'Allow photo access so you can set a profile picture.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
      base64: true,
    });
    if (result.canceled || !result.assets[0]?.base64) return;
    if (!profile) {
      showInfo('Upload failed', 'Your profile is not loaded yet. Try again.');
      return;
    }

    setUploading(true);
    try {
      const { avatarUrl, error } = await uploadAvatar(
        profile.id,
        result.assets[0],
        decode
      );
      if (error || !avatarUrl) {
        showInfo('Upload failed', error ?? 'Please try again.');
        return;
      }
      setProfile({ ...profile, avatar_url: avatarUrl });
    } catch (e) {
      showInfo(
        'Upload failed',
        e instanceof Error ? e.message : 'Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <FigmaBackground
        image={require('@/assets/figma/bg-profile-expanded.jpg')}
      >
        <LoadingUi text="Loading your profile..." />
      </FigmaBackground>
    );
  }

  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'Done').length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const initial = profile?.name?.charAt(0).toUpperCase() ?? 'A';

  // Avatar tingginya mengikuti skala lebar (x), posisi vertikal
  // mengikuti skala tinggi (y). Di viewport pendek (700) cincin
  // avatar menimpa nama kalau top-nya tetap angka Figma, jadi
  // semua blok di bawah avatar di-anchor ke dasar cincin.
  const avatarBottom = y(88) + x(226);
  const nameTop = Math.max(y(322), avatarBottom + 8);
  const emailTop = nameTop + y(40);
  const menuTop = Math.max(y(408), emailTop + 34);
  const statsTop = menuTop + y(150);

  const menu = [
    {
      icon: require('@/assets/figma/profile-icon-categories.png'),
      label: 'Manage Categories',
      top: menuTop,
      action: () => router.push('/categories'),
    },
    {
      icon: require('@/assets/figma/profile-icon-settings.png'),
      label: 'Settings',
      top: menuTop + y(70),
      action: () => router.push('/settings'),
    },
  ];

  return (
    <FigmaBackground image={require('@/assets/figma/bg-profile-expanded.jpg')}>
      {/* Avatar: foto lingkaran di belakang frame cincin Figma 226 */}
      <View
        style={{
          position: 'absolute',
          left: x(82),
          top: y(88),
          width: x(226),
          height: x(226),
        }}
      >
        {profile?.avatar_url ? (
          <Image
            source={{ uri: profile.avatar_url }}
            style={{
              position: 'absolute',
              left: x(13),
              top: x(13),
              width: x(200),
              height: x(200),
              borderRadius: x(100),
              backgroundColor: '#E8F6F9',
            }}
            resizeMode="cover"
          />
        ) : (
          <View
            style={{
              position: 'absolute',
              left: x(13),
              top: x(13),
              width: x(200),
              height: x(200),
              borderRadius: x(100),
              backgroundColor: '#164E63',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: FONT.adlam,
                fontSize: x(72),
                color: '#FFF6E5',
              }}
            >
              {initial}
            </Text>
          </View>
        )}
        <Image
          source={require('@/assets/figma/profile-avatar-frame.png')}
          style={{ width: x(226), height: x(226) }}
          resizeMode="contain"
        />
      </View>

      {/* Badge kamera: tap untuk ganti foto */}
      <TouchableOpacity
        onPress={pickAvatar}
        activeOpacity={0.85}
        disabled={uploading}
        hitSlop={8}
        style={{
          position: 'absolute',
          left: x(112),
          top: y(88) + x(184),
          width: x(41),
          height: x(41),
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Image
          source={require('@/assets/figma/profile-camera-badge.png')}
          style={{ width: x(41), height: x(41), opacity: uploading ? 0.5 : 1 }}
          resizeMode="contain"
        />
        {uploading ? (
          <ActivityIndicator
            color="#FFFFFF"
            style={{ position: 'absolute' }}
          />
        ) : null}
      </TouchableOpacity>

      {/* Nama + pensil: tap untuk Edit Profile */}
      <TouchableOpacity
        onPress={() => router.push('/edit-profile')}
        activeOpacity={0.8}
        style={{
          position: 'absolute',
          left: x(35),
          right: x(35),
          top: nameTop,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: x(10),
        }}
      >
        <Image
          source={require('@/assets/figma/profile-icon-pencil.png')}
          style={{
            width: x(24),
            height: x(24),
            tintColor: dark ? undefined : '#4A5A73',
          }}
          resizeMode="contain"
        />
        <Text
          numberOfLines={1}
          style={{
            fontFamily: FONT.adlam,
            fontSize: x(27.194),
            color: ink,
          }}
        >
          {profile?.name ?? 'Aruna User'}
        </Text>
      </TouchableOpacity>
      <Text
        numberOfLines={1}
        style={{
          position: 'absolute',
          left: x(35),
          right: x(35),
          top: emailTop,
          textAlign: 'center',
          fontFamily: FONT.acme,
          fontSize: x(14),
          color: sub,
        }}
      >
        {profile?.email}
      </Text>

      {/* Dua baris menu pill gelap 319x55 */}
      {menu.map((item) => (
        <TouchableOpacity
          key={item.label}
          onPress={item.action}
          activeOpacity={0.85}
          style={{
            position: 'absolute',
            left: x(35),
            top: item.top,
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
            source={item.icon}
            style={{
              width: x(22),
              height: x(22),
              tintColor: dark ? undefined : '#4A5A73',
            }}
            resizeMode="contain"
          />
          <Text
            style={{
              flex: 1,
              marginLeft: x(18),
              fontFamily: FONT.adlam,
              fontSize: x(16.684),
              color: ink,
            }}
          >
            {item.label}
          </Text>
          <Image
            source={require('@/assets/figma/profile-icon-chevron.png')}
            style={{
              width: x(35),
              height: x(35),
              tintColor: dark ? undefined : '#4A5A73',
            }}
            resizeMode="contain"
          />
        </TouchableOpacity>
      ))}

      {/* Statistik: tidak ada di frame, ditaruh kecil di ruang kosong
          bawah menu supaya fungsi lama tetap bisa diakses. Saat
          muat gagal, banner error menggantikan pill ini (statistik
          0 palsu tidak ditampilkan, banner tidak menimpanya). */}
      {loadError ? null : (
      <View
        style={{
          position: 'absolute',
          left: x(35),
          right: x(35),
          top: statsTop,
          alignItems: 'center',
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: x(8),
            borderWidth: 1,
            borderColor: dark ? 'rgba(148,163,184,0.35)' : 'rgba(20,33,61,0.15)',
            borderRadius: 999,
            paddingHorizontal: x(18),
            paddingVertical: y(10),
            backgroundColor: dark ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.88)',
          }}
        >
          <Text
            style={{
              fontFamily: FONT.acme,
              fontSize: x(13.5),
              color: ink,
            }}
          >
            {total} Tasks
          </Text>
          <Text style={{ color: sub }}>•</Text>
          <Text
            style={{
              fontFamily: FONT.acme,
              fontSize: x(13.5),
              color: dark ? '#2DD4BF' : '#0F766E',
            }}
          >
            {percent}% Summit Progress
          </Text>
        </View>
      </View>
      )}

      {loadError ? (
        <View
          style={{
            position: 'absolute',
            left: x(35),
            right: x(35),
            // Dibatasi di atas navbar (85 + inset): di viewport
            // pendek kartu error tidak menimpa navbar bawah.
            top: Math.min(
              statsTop + y(58),
              Math.max(menuTop + y(140), windowHeight - y(85) - 148)
            ),
            alignItems: 'center',
            zIndex: 6,
          }}
        >
          <ErrorState
            message={loadError}
            onRetry={load}
            retrying={retrying}
            compact
          />
        </View>
      ) : null}
    </FigmaBackground>
  );
}
