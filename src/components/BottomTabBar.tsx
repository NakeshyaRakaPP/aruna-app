import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FigmaNavbar } from './FigmaKit';

interface TabBarProps {
  state: { index: number; routes: { key: string; name: string }[] };
  navigation: {
    emit: (event: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
    navigate: (name: string) => void;
  };
}

// Navbar bawah persis frame Figma (lihat FigmaNavbar di FigmaKit)
export default function BottomTabBar({ state, navigation }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const active = state.routes[state.index]?.name ?? 'dashboard';

  const onPress = (name: string) => {
    const route = state.routes.find((r) => r.name === name);
    if (!route) return;
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (name !== active && !event.defaultPrevented) {
      navigation.navigate(name);
    }
  };

  return (
    <View style={{ height: 0 }}>
      <FigmaNavbar active={active} onPress={onPress} bottomInset={insets.bottom} />
    </View>
  );
}
