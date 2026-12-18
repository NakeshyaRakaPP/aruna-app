import { Ionicons } from '@expo/vector-icons';
import { showInfo } from '@/components/ConfirmDialog';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MyButton, MyTextInput, ScreenBackground } from '@/components';
import { goBackOr } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Error per-field dibersihkan begitu field-nya diubah jadi
  // valid; error basi tidak boleh tinggal sesudah user membetulkan.
  const clearError = (key: string) =>
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  const onCurrentChange = (value: string) => {
    setCurrentPassword(value);
    if (value) clearError('current');
    if (newPassword && newPassword !== value) clearError('new');
  };
  const onNewChange = (value: string) => {
    setNewPassword(value);
    if (value.length >= 6 && value !== currentPassword) clearError('new');
    if (confirmPassword === value) clearError('confirm');
  };
  const onConfirmChange = (value: string) => {
    setConfirmPassword(value);
    if (value === newPassword) clearError('confirm');
  };

  const handleSave = async () => {
    const next: Record<string, string> = {};
    if (!currentPassword) next.current = 'Current password is required';
    if (!newPassword) next.new = 'New password is required';
    else if (newPassword.length < 6)
      next.new = 'Password must be at least 6 characters';
    else if (newPassword === currentPassword)
      next.new = 'New password must be different from the current one';
    if (confirmPassword !== newPassword)
      next.confirm = 'Passwords do not match';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      // E-mail verifikasi diambil dari akun auth yang sedang login,
      // bukan dari baris profil yang bisa kosong/basi.
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user?.email) {
        showInfo(
          'Could not change password',
          userError?.message ??
            'Your session could not be verified. Please log in again.'
        );
        return;
      }
      // Verifikasi password lama dulu sebelum mengganti
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (signInError) {
        setErrors({ current: 'Current password is incorrect' });
        return;
      }
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        showInfo('Could not change password', error.message);
        return;
      }
      await showInfo('Password changed', 'Your new password is active now.');
      goBackOr(router, '/settings');
    } catch (e) {
      showInfo(
        'Could not change password',
        e instanceof Error ? e.message : 'Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenBackground>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={
          Platform.OS === 'ios'
            ? 'padding'
            : Platform.OS === 'android'
              ? 'height'
              : undefined
        }
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
          <View style={styles.header}>
            <TouchableOpacity onPress={() => goBackOr(router, '/settings')} hitSlop={12}>
              <Ionicons name="chevron-back" size={28} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.text }]}>
              Change Password
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <MyTextInput
            label="Current Password"
            icon="lock-closed-outline"
            placeholder="Your current password"
            value={currentPassword}
            onChangeText={onCurrentChange}
            secureTextEntry
            error={errors.current}
            containerStyle={styles.field}
          />
          <MyTextInput
            label="New Password"
            icon="key-outline"
            placeholder="At least 6 characters"
            value={newPassword}
            onChangeText={onNewChange}
            secureTextEntry
            error={errors.new}
            containerStyle={styles.field}
          />
          <MyTextInput
            label="Confirm New Password"
            icon="lock-closed-outline"
            placeholder="Repeat your new password"
            value={confirmPassword}
            onChangeText={onConfirmChange}
            secureTextEntry
            error={errors.confirm}
            containerStyle={styles.field}
          />

          <View style={styles.saveWrap}>
            <MyButton
              text={saving ? 'Saving...' : 'Save Password'}
              btnType="Primary"
              action={handleSave}
              disabled={saving}
            />
          </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 24, paddingBottom: 160 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    marginBottom: 34,
  },
  headerTitle: { fontFamily: 'ADLaMDisplay_400Regular',  fontSize: 24, fontWeight: '800' },
  headerSpacer: { width: 28 },
  field: { marginBottom: 20 },
  saveWrap: { marginTop: 14 },
});
