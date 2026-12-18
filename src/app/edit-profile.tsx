import { decode } from 'base64-arraybuffer';
import { showInfo } from '@/components/ConfirmDialog';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ErrorState, LoadingUi } from '@/components';
import {
  FONT,
  FigmaBack,
  FigmaBackground,
  FigmaNavbar,
  GradientButton,
  useFieldRise,
  useFigmaScale,
} from '@/components/FigmaKit';
import { ensureProfileWithError, uploadAvatar } from '@/lib/data';
import { goBackOr } from '@/lib/navigation';
import { useTheme } from '@/lib/theme';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

// Edit Profile persis frame Figma (export manual Raka, 390x844):
// header avatar sama dengan Profile, field pill Username + E-mail
// terkunci, tombol gradasi Save Changes, navbar Profile aktif.
export default function EditProfileScreen() {
  const router = useRouter();
  const { dark } = useTheme();
  const { x, y, sy, windowHeight } = useFigmaScale();
  const ink = dark ? '#FFFFFF' : '#14213D';
  const { scrollRef, focusField, blurField, contentHeight } = useFieldRise();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  // Username yang sudah diketik user: retry muat profil tidak
  // boleh menimpanya dengan nama lama dari server.
  const nameEditedRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadedOnce = useRef(false);
  const generation = useRef(0);

  // Muat sekali saja: fokus ulang (mis. balik dari pemilih foto)
  // tidak boleh menimpa username yang belum disimpan.
  const load = useCallback(async () => {
    const gen = ++generation.current;
    setRetrying(true);
    try {
      const { profile: data, error } = await ensureProfileWithError();
      if (gen !== generation.current) return;
      setProfile((prev) => data ?? prev);
      if (!nameEditedRef.current) setName(data?.name ?? '');
      setLoadError(error);
    } catch (e) {
      if (gen === generation.current) {
        setLoadError(
          e instanceof Error ? e.message : 'Please try again.'
        );
      }
    } finally {
      if (gen === generation.current) {
        setLoading(false);
        setRetrying(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!loadedOnce.current) {
        loadedOnce.current = true;
        load();
      }
      // Blur BUKAN unmount: layar tetap di stack, jadi hasil load
      // yang sedang berjalan tetap berlaku. Menaikkan generation
      // di sini membatalkan load itu (loading tidak pernah
      // dibersihkan) sementara loadedOnce mengunci muat ulang —
      // layar nyangkut di "Loading profile..." selamanya.
      // Generation hanya untuk load yang lebih baru (retry)
      // menimpa load lama; username terlindungi nameEditedRef.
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
      // Hanya foto yang diperbarui di tempat; username yang belum
      // disimpan tidak disentuh (tidak ada reload form).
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

  const savingRef = useRef(false);
  const handleSave = async () => {
    if (savingRef.current) return;
    if (!name.trim()) {
      setNameError('Username is required');
      return;
    }
    if (!profile) {
      showInfo(
        'Save failed',
        'Your profile is not loaded yet. Go back and try again.'
      );
      return;
    }
    setNameError('');
    savingRef.current = true;
    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .update({ name: name.trim() })
        .eq('id', profile.id)
        .select('id');
      if (error) {
        showInfo('Save failed', error.message);
        return;
      }
      if (!data || data.length === 0) {
        showInfo('Save failed', 'Your profile could not be found.');
        return;
      }
      goBackOr(router, '/(tabs)/profile');
    } catch (e) {
      showInfo(
        'Save failed',
        e instanceof Error ? e.message : 'Please try again.'
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <FigmaBackground image={require('@/assets/figma/bg-profile-expanded.jpg')}>
        <LoadingUi text="Loading profile..." />
      </FigmaBackground>
    );
  }

  const initial = profile?.name?.charAt(0).toUpperCase() ?? 'A';
  // Di viewport pendek cincin avatar (skala lebar) menimpa field
  // pertama (skala tinggi); anchor field ke dasar cincin.
  const usernameTop = Math.max(332, (y(88) + x(226) + 18) / Math.max(sy, 0.01));

  const field = (
    label: string,
    icon: number,
    top: number,
    value: string,
    options: {
      editable?: boolean;
      locked?: boolean;
      onChangeText?: (v: string) => void;
      error?: string;
    } = {}
  ) => (
    <View
      style={{ position: 'absolute', left: x(35), top: y(top), width: x(319) }}
    >
      <View
        style={{
          position: 'absolute',
          left: x(22),
          top: y(-10),
          zIndex: 2,
          backgroundColor: dark ? 'rgba(4,10,24,0.94)' : 'rgba(255,255,255,0.94)',
          borderRadius: x(6),
          paddingHorizontal: x(6),
          paddingVertical: y(2),
        }}
      >
        <Text
          style={{
            fontFamily: FONT.adlam,
            fontSize: x(11.754),
            lineHeight: y(15),
            color: ink,
          }}
        >
          {label}
        </Text>
      </View>
      <View
        style={{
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
            width: x(20),
            height: x(20),
            tintColor: dark ? undefined : '#4A5A73',
          }}
          resizeMode="contain"
        />
        <TextInput
          value={value}
          onChangeText={options.onChangeText}
          editable={options.editable !== false}
          placeholder="Your name"
          placeholderTextColor={dark ? 'rgba(255,255,255,0.45)' : 'rgba(20,33,61,0.45)'}
          onFocus={() => focusField(top)}
          onBlur={() => blurField(top)}
          style={{
            flex: 1,
            marginLeft: x(18),
            fontFamily: FONT.adlam,
            fontSize: x(16.684),
            color: options.locked
              ? dark
                ? 'rgba(255,255,255,0.75)'
                : '#4A5A73'
              : ink,
            padding: 0,
          }}
        />
        {options.locked ? (
          <Image
            source={require('@/assets/figma/profile-icon-lock.png')}
              style={{
              width: x(20),
              height: x(20),
              tintColor: dark ? undefined : '#4A5A73',
            }}
            resizeMode="contain"
          />
        ) : null}
      </View>
      {options.error ? (
        <View
          style={{
            alignSelf: 'flex-start',
            marginTop: y(4),
            marginLeft: x(20),
            backgroundColor: dark ? 'rgba(4,10,24,0.94)' : 'rgba(255,255,255,0.94)',
            borderRadius: x(6),
            paddingHorizontal: x(7),
            paddingVertical: y(2),
            zIndex: 3,
          }}
        >
          <Text
            style={{
              fontFamily: FONT.acme,
              fontSize: x(12),
              lineHeight: y(15),
              color: '#F78585',
            }}
          >
            {options.error}
          </Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <FigmaBackground image={require('@/assets/figma/bg-profile-expanded.jpg')}>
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
            <FigmaBack onPress={() => goBackOr(router, '/(tabs)/profile')} top={57} />
            {/* Header avatar sama dengan Profile */}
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
                style={{
                  width: x(41),
                  height: x(41),
                  opacity: uploading ? 0.5 : 1,
                }}
                resizeMode="contain"
              />
              {uploading ? (
                <ActivityIndicator
                  color="#FFFFFF"
                  style={{ position: 'absolute' }}
                />
              ) : null}
            </TouchableOpacity>

            {field(
              'Username',
              require('@/assets/figma/profile-icon-person.png'),
              usernameTop,
              name,
              { onChangeText: (value: string) => {
                nameEditedRef.current = true;
                setName(value);
                if (value.trim()) setNameError('');
              }, error: nameError }
            )}
            {field(
              'E-mail',
              require('@/assets/figma/profile-icon-email.png'),
              usernameTop + 70 + (nameError ? 24 : 0),
              profile?.email ?? '',
              { editable: false, locked: true }
            )}

            <GradientButton
              text={saving ? 'Saving...' : 'Save Changes'}
              top={usernameTop + 146 + (nameError ? 24 : 0)}
              onPress={handleSave}
              disabled={saving}
            />

            {loadError ? (
              <View
                style={{
                  position: 'absolute',
                  left: x(35),
                  right: x(35),
                  top: Math.max(
                    y(usernameTop + 210),
                    Math.min(
                      y(usernameTop + 222),
                      windowHeight - y(85) - 140
                    )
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
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <FigmaNavbar
        active="profile"
        onPress={(name) => router.navigate(`/(tabs)/${name}` as never)}
      />
    </FigmaBackground>
  );
}
