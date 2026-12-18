import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface ChipProps {
  text: string;
  bg: string;
  color: string;
}

export default function Chip({ text, bg, color }: ChipProps) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.text, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  text: { fontSize: 11, fontWeight: '700' },
});
