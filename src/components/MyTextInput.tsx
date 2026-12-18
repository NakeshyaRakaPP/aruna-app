import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { palette } from '@/constants/colors';
import { useTheme } from '@/lib/theme';

interface MyTextInputProps extends TextInputProps {
  label?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  error?: string;
  containerStyle?: ViewStyle;
  glass?: boolean;
}

export default function MyTextInput({
  label,
  icon,
  error,
  containerStyle,
  glass,
  secureTextEntry,
  style,
  onFocus,
  onBlur,
  ...props
}: MyTextInputProps) {
  const { colors } = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [hidden, setHidden] = useState(true);
  const isPassword = !!secureTextEntry;

  return (
    <View style={containerStyle}>
      {label ? (
        <Text style={[styles.label, { color: glass ? palette.cream : colors.text }]}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.box,
          {
            backgroundColor: glass ? 'rgba(15,23,42,0.55)' : colors.input,
            borderColor: error
              ? palette.danger
              : isFocused
                ? palette.teal
                : glass
                  ? 'rgba(255,246,229,0.35)'
                  : colors.border,
          },
        ]}
      >
        {icon ? (
          <Ionicons
            name={icon}
            size={20}
            color={isFocused ? palette.teal : palette.muted}
            style={styles.icon}
          />
        ) : null}
        <TextInput
          {...props}
          secureTextEntry={isPassword ? hidden : false}
          placeholderTextColor="#94A3B8"
          onFocus={(e) => {
            setIsFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setIsFocused(false);
            onBlur?.(e);
          }}
          style={[
            styles.input,
            { color: glass ? '#FFFFFF' : colors.text },
            style,
          ]}
        />
        {isPassword ? (
          <TouchableOpacity onPress={() => setHidden(!hidden)} hitSlop={10}>
            <Ionicons
              name={hidden ? 'eye-off-outline' : 'eye-outline'}
              size={21}
              color={palette.muted}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 18,
    minHeight: 56,
  },
  icon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, paddingVertical: 14 },
  error: { color: palette.danger, fontSize: 12.5, marginTop: 6, marginLeft: 6 },
});
