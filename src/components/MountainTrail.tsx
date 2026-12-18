import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';
import { palette } from '@/constants/colors';

// Jalur pendakian bercahaya menuju bendera puncak.
// progress 0..1 menentukan sejauh mana jalur menyala + posisi pendaki.
const TRAIL: [number, number][] = [
  [8, 148],
  [52, 138],
  [92, 142],
  [128, 118],
  [158, 122],
  [186, 92],
  [214, 96],
  [238, 64],
  [262, 48],
  [284, 30],
];

function pointAt(progress: number): [number, number] {
  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < TRAIL.length; i++) {
    const dx = TRAIL[i][0] - TRAIL[i - 1][0];
    const dy = TRAIL[i][1] - TRAIL[i - 1][1];
    const len = Math.hypot(dx, dy);
    lengths.push(len);
    total += len;
  }
  let target = Math.max(0, Math.min(1, progress)) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (target <= lengths[i]) {
      const t = lengths[i] === 0 ? 0 : target / lengths[i];
      return [
        TRAIL[i][0] + (TRAIL[i + 1][0] - TRAIL[i][0]) * t,
        TRAIL[i][1] + (TRAIL[i + 1][1] - TRAIL[i][1]) * t,
      ];
    }
    target -= lengths[i];
  }
  return TRAIL[TRAIL.length - 1];
}

function completedPoints(progress: number): string {
  const [hx, hy] = pointAt(progress);
  const pts: [number, number][] = [];
  // ambil titik jalur sampai sebelum pendaki, lalu pendaki sebagai ujung
  let acc = 0;
  const total = TRAIL.reduce((sum, p, i) => {
    if (i === 0) return sum;
    return sum + Math.hypot(p[0] - TRAIL[i - 1][0], p[1] - TRAIL[i - 1][1]);
  }, 0);
  const target = Math.max(0, Math.min(1, progress)) * total;
  pts.push(TRAIL[0]);
  for (let i = 1; i < TRAIL.length; i++) {
    acc += Math.hypot(TRAIL[i][0] - TRAIL[i - 1][0], TRAIL[i][1] - TRAIL[i - 1][1]);
    if (acc < target) pts.push(TRAIL[i]);
    else break;
  }
  pts.push([hx, hy]);
  return pts.map((p) => p.join(',')).join(' ');
}

export default function MountainTrail({ progress }: { progress: number }) {
  const [hx, hy] = pointAt(progress);
  const trailPoints = TRAIL.map((p) => p.join(',')).join(' ');

  return (
    <View style={styles.container}>
      <Svg width="100%" height={170} viewBox="0 0 320 170">
        {/* siluet gunung */}
        <Path
          d="M0 170 L40 120 L78 140 L120 92 L152 118 L196 70 L228 96 L284 26 L320 78 L320 170 Z"
          fill="rgba(15,35,66,0.88)"
        />
        <Path
          d="M0 170 L60 138 L110 152 L168 112 L214 134 L262 92 L320 130 L320 170 Z"
          fill="rgba(8,20,42,0.95)"
        />
        {/* jalur penuh (redup) + bagian selesai (menyala) */}
        <Polyline
          points={trailPoints}
          fill="none"
          stroke="rgba(148,163,184,0.45)"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1 7"
        />
        <Polyline
          points={completedPoints(progress)}
          fill="none"
          stroke={palette.teal}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* bendera puncak */}
        <Path d="M284 30 L284 8" stroke={palette.gold} strokeWidth={2.5} strokeLinecap="round" />
        <Path d="M284 8 L300 13 L284 19 Z" fill={palette.gold} />
        <Circle cx={284} cy={30} r={4} fill={palette.gold} />
        {/* lingkaran pendaki */}
        <Circle cx={hx} cy={hy} r={13} fill="#0B1220" stroke={palette.gold} strokeWidth={2.5} />
      </Svg>
      <View
        style={[
          styles.hiker,
          { left: `${(hx / 320) * 100}%`, top: hy - 9 },
        ]}
      >
        <MaterialCommunityIcons name="hiking" size={17} color={palette.gold} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { position: 'relative' },
  hiker: {
    position: 'absolute',
    marginLeft: -8.5,
    width: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
