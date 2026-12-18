import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@/lib/theme';
import { FONT } from './FigmaKit';

// Keadaan gagal muat: pesan jujur + tombol coba lagi. Dipakai
// menggantikan daftar kosong palsu saat fetch error.
export default function ErrorState({
  message,
  onRetry,
  retrying = false,
  compact = false,
}: {
  message: string;
  onRetry: () => void;
  // Selama retry berjalan tombol nonaktif + berlabel Retrying,
  // supaya tap beruntun tidak menumpuk permintaan muat ulang.
  retrying?: boolean;
  // Varian pendek untuk ruang sempit (mis. Profile di viewport
  // pendek, supaya tidak menimpa navbar).
  compact?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignSelf: 'center',
        width: '86%',
        maxWidth: 340,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.cardSoft,
        paddingHorizontal: compact ? 18 : 22,
        paddingVertical: compact ? 14 : 20,
        alignItems: 'center',
        gap: 10,
      }}
    >
      <Text
        style={{
          fontFamily: FONT.adlam,
          fontSize: 16,
          color: colors.text,
          textAlign: 'center',
        }}
      >
        Could not load your data
      </Text>
      <Text
        style={{
          fontFamily: FONT.acme,
          fontSize: 12.5,
          lineHeight: 17,
          color: colors.muted,
          textAlign: 'center',
        }}
      >
        {message}
      </Text>
      <TouchableOpacity
        onPress={onRetry}
        disabled={retrying}
        activeOpacity={0.85}
        style={{
          marginTop: 4,
          borderRadius: 999,
          backgroundColor: 'rgba(113,255,236,0.84)',
          paddingHorizontal: 22,
          paddingVertical: compact ? 8 : 10,
          opacity: retrying ? 0.55 : 1,
        }}
      >
        <Text style={{ fontFamily: FONT.adlam, fontSize: 14, color: '#1B2A4A' }}>
          {retrying ? 'Retrying...' : 'Try again'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
