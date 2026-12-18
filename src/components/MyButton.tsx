import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { palette } from '@/constants/colors';

interface MyButtonProps {
  text: string;
  btnType: 'Primary' | 'Secondary' | 'Danger';
  action: () => void;
  disabled?: boolean;
}

export default function MyButton({ text, btnType, action, disabled }: MyButtonProps) {
  return (
    <TouchableOpacity
      style={[
        styles.button,
        btnType === 'Primary' && styles.primary,
        btnType === 'Secondary' && styles.secondary,
        btnType === 'Danger' && styles.danger,
        disabled && styles.disabled,
      ]}
      onPress={action}
      disabled={disabled}
      activeOpacity={0.85}
    >
      <Text
        style={[
          styles.text,
          btnType === 'Secondary' && styles.textSecondary,
          btnType === 'Danger' && styles.textDanger,
        ]}
      >
        {text}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  primary: {
    backgroundColor: palette.teal,
    shadowColor: palette.teal,
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  secondary: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: palette.border,
  },
  danger: {
    backgroundColor: 'rgba(248,113,113,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.55)',
  },
  disabled: { opacity: 0.55 },
  text: { fontSize: 16, fontWeight: '700', color: '#042F2E' },
  textSecondary: { color: palette.teal },
  textDanger: { color: palette.danger },
});
