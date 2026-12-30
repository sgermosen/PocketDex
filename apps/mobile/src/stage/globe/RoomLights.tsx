/** Behind the table there is a room: its lamps are far away and out of focus. Unit: the radius of the glass. */
import type { RealmTheme } from '@game/core';
import { ViroNode } from '@reactvision/react-viro';
import { useMemo } from 'react';
import { Swarm } from '../effects/Swarm.tsx';
import { mixHex } from '../look/moods.ts';
import { smooth } from '../math.ts';
import { useCalm } from '../use-quality.ts';
import { worldsNow } from './rising.ts';
import { TABLE_YAW } from './view.ts';

/** tone: 0 = lamp, 1 = colour of the globe, 2 = window. */
const LIGHTS = [
  { x: -1.75, y: -1.25, wide: 1.15, tone: 0 },
  { x: -0.7, y: -0.45, wide: 0.75, tone: 1 },
  { x: 0.35, y: -1.0, wide: 0.55, tone: 2 },
  { x: 1.2, y: -0.3, wide: 1.0, tone: 0 },
  { x: 1.95, y: -1.55, wide: 0.7, tone: 1 },
  { x: -2.55, y: -0.2, wide: 0.6, tone: 2 },
  { x: 2.75, y: -0.75, wide: 1.2, tone: 0 },
  { x: -3.3, y: -1.5, wide: 0.9, tone: 1 },
] as const;
const AWAY = -6.5;

export function RoomLights({ theme, dark }: { theme: RealmTheme; dark: boolean }) {
  const calm = useCalm();
  const colors = useMemo(() => {
    const tones = dark
      ? ['#ffb45e', theme.accent, '#7fa2ff']
      : ['#fff0d0', mixHex(theme.accent, '#ffffff', 0.5), '#ffffff'];
    return LIGHTS.map(({ tone }) => tones[tone]!);
  }, [theme, dark]);
  return (
    <ViroNode rotation={[0, TABLE_YAW, 0]} opacity={dark ? 0.1 : 0.2}>
      <Swarm
        key={colors.join()}
        sprite="dot"
        // what shines leaves a mark in the corners of its picture, too, and the glass in front of it would show them as a box
        blend="cover"
        colors={colors}
        move={(i, time) => {
          const { x, y, wide } = LIGHTS[i]!;
          const slow = calm ? 0 : time;
          return {
            at: [x + 0.05 * Math.sin(slow * 0.23 + i * 2), y + 0.04 * Math.sin(slow * 0.31 + i), AWAY],
            width: wide * (1 + 0.05 * Math.sin(slow * 0.5 + i * 1.7)) * smooth(0.5, 1, worldsNow.little),
          };
        }}
      />
    </ViroNode>
  );
}
