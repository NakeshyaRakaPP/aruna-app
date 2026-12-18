import React from 'react';
import { TouchableOpacity } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { palette } from '@/constants/colors';
import type { TaskStatus } from '@/lib/types';

// Status sebagai fase bulan: sabit = Todo, separuh = In Progress,
// bulan penuh emas + centang = Done. Tap untuk siklus status.
export default function MoonStatus({
  status,
  size = 34,
  onPress,
}: {
  status: TaskStatus;
  size?: number;
  onPress?: () => void;
}) {
  const r = 13;
  const content = (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {status === 'Todo' && (
        <Path
          d="M21 4 A13 13 0 1 0 21 28 A10.5 10.5 0 1 1 21 4 Z"
          fill="none"
          stroke="#94A3B8"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      )}
      {status === 'In Progress' && (
        <>
          <Circle cx={16} cy={16} r={r} fill="none" stroke="#38BDF8" strokeWidth={2} />
          <Path d="M16 3 A13 13 0 0 1 16 29 Z" fill="#38BDF8" />
        </>
      )}
      {status === 'Done' && (
        <>
          <Circle cx={16} cy={16} r={r} fill={palette.gold} />
          <Path
            d="M10.5 16.5 L14.5 20.5 L22 11.5"
            fill="none"
            stroke="#713F12"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </Svg>
  );

  if (!onPress) return content;
  return (
    <TouchableOpacity onPress={onPress} hitSlop={10} activeOpacity={0.7}>
      {content}
    </TouchableOpacity>
  );
}
