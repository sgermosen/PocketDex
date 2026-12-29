import type { SkPath } from '@shopify/react-native-skia';
import {
  Canvas,
  Circle,
  DashPathEffect,
  Group,
  Oval,
  Path,
  RadialGradient,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import type { SharedValue } from 'react-native-reanimated';
import { interpolateColor, useDerivedValue } from 'react-native-reanimated';
import { heart, oval } from '../../ui/icons/draw.ts';

export interface FeltHeartProps {
  /** Width of the heart in points. The canvas around it is ROOM times as wide. */
  size: number;
  /** 0 = cold, 1 = warm all over. */
  warmth: SharedValue<number>;
  /** Where the hand pushes it, -1 to 1. */
  lean: SharedValue<{ x: number; y: number }>;
  /** 0-1, a hand lies on it. */
  press: SharedValue<number>;
  /** Seconds, for the heartbeat. Stands still in calm motion. */
  time: SharedValue<number>;
}
export const ROOM = 1.6;

// the heart is 100 wide and lies in the middle of 160
const path = (d: string): SkPath => Skia.Path.MakeFromSVGString(d) ?? Skia.PathBuilder.Make().build();
const SHAPE = heart(50, 50, 96, 90);
const HEART = path(SHAPE);
const SEAM = path(heart(50, 49, 80, 74));
/** Everything but the heart: moved a little, it leaves a lit edge on one side and a shadow on the other. */
const OUTSIDE = path(`M-60 -60H160V160H-60Z${SHAPE}`);
const TOP = 5;
const BOTTOM = 97;

/** Wool has hairs. Always the same ones. */
const HAIRS = path(
  Array.from({ length: 70 }, (_, i) => {
    const chance = (k: number): number => {
      const v = Math.sin((i + 1) * k) * 43758.5453;
      return v - Math.floor(v);
    };
    const [x, y, turn] = [4 + chance(12.9) * 92, 6 + chance(78.2) * 88, chance(37.7) * Math.PI];
    const long = 3 + chance(5.3) * 4;
    return `M${x} ${y}q${Math.cos(turn) * long * 0.5 + 1} ${Math.sin(turn) * long * 0.5} ${Math.cos(turn) * long} ${Math.sin(turn) * long}`;
  }).join(''),
);
const flake = (x: number, y: number, r: number): string =>
  [0, 60, 120]
    .map((turn) => {
      const a = ((turn + 15) * Math.PI) / 180;
      return `M${x - Math.cos(a) * r} ${y - Math.sin(a) * r}L${x + Math.cos(a) * r} ${y + Math.sin(a) * r}`;
    })
    .join('');
const FROST = path(flake(22, 27, 5.5) + flake(77, 30, 4.5) + flake(66, 72, 5) + flake(35, 74, 3.6));

const ASLEEP = path('M28 43Q35 49 42 43M58 43Q65 49 72 43');
const JOY = path('M28 45Q35 36 42 45M58 45Q65 36 72 45');
const SAD = path('M29 33.6L38 30.4M71 33.6L62 30.4');
const SPARK = path(oval(33.6, 40.6, 1.7) + oval(63.6, 40.6, 1.7));
const INK = '#2b2540';

const COLD = { base: '#a9bfdc', light: '#cfdef0', shade: '#8ea6c9', rim: '#4c6190', seam: '#e3edf8', hair: '#dbe7f5' };
const WARM = { base: '#f4695a', light: '#ffa08c', shade: '#dd4a4d', rim: '#8e2340', seam: '#ffd9c4', hair: '#ff9a86' };

function Felt({ tone }: { tone: typeof COLD }) {
  return (
    <Group clip={HEART}>
      <Path path={HEART} color={tone.base} />
      <Path path={HAIRS} color={tone.hair} style="stroke" strokeWidth={1} strokeCap="round" opacity={0.6} />
      <Path path={OUTSIDE} fillType="evenOdd" color={tone.light} transform={[{ translateX: 3 }, { translateY: 3.6 }]} />
      <Path
        path={OUTSIDE}
        fillType="evenOdd"
        color={tone.shade}
        transform={[{ translateX: -4 }, { translateY: -5.4 }]}
      />
    </Group>
  );
}

const soft = (from: number, to: number, value: number): number => {
  'worklet';
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** A small heart of felt. Cold it is blue and asleep, and warmth rises in it like tea in a cup. Drawn completely on the UI thread. */
export function FeltHeart({ size, warmth, lean, press, time }: FeltHeartProps) {
  const pose = useDerivedValue(() => {
    const w = warmth.value;
    const t = time.value;
    const p = (t % 1.15) / 1.15;
    const beat = Math.exp(-((p - 0.12) ** 2) / 0.004) + 0.6 * Math.exp(-((p - 0.3) ** 2) / 0.006);
    // it shivers now and then as long as it is cold
    const shiver = Math.sin(t * 46) * Math.max(0, 0.22 - w) * 5 * soft(0.55, 0.8, Math.sin(t * 2.1));
    return [
      { translateX: 80 + lean.value.x * 7 + shiver },
      { translateY: 82 + lean.value.y * 5 },
      { rotate: lean.value.x * 0.13 },
      { scaleX: 1 + beat * 0.05 * w + press.value * 0.035 },
      { scaleY: 1 + beat * 0.05 * w - press.value * 0.045 },
      { translateX: -50 },
      { translateY: -52 },
    ];
  });
  const glow = useDerivedValue(() => soft(0.05, 1, warmth.value));

  /** The upper edge of the warmth, a soft wave. The tip of a heart is thin: the first warmth has to climb higher to be seen. */
  const edge = (x: number): number => {
    'worklet';
    const level = BOTTOM - (BOTTOM - TOP) * warmth.value ** 0.66;
    return (
      level + Math.sin(x * 0.19 + time.value * 2.4) * 1.9 * Math.min(1, warmth.value * 12, (1 - warmth.value) * 12)
    );
  };
  const wave = useDerivedValue(() => {
    const line = Skia.PathBuilder.Make().moveTo(-2, edge(-2));
    for (let x = 3; x <= 103; x += 5) line.lineTo(x, edge(x));
    return line.build();
  });
  const warm = useDerivedValue(() => {
    const area = Skia.PathBuilder.Make().moveTo(-10, 120).lineTo(-10, edge(-2));
    for (let x = -2; x <= 103; x += 5) area.lineTo(x, edge(x));
    return area.lineTo(110, edge(103)).lineTo(110, 120).close().build();
  });
  const stitches = useDerivedValue(() => soft(0.01, 0.06, warmth.value) * (1 - soft(0.94, 0.99, warmth.value)));
  const rim = useDerivedValue(() => interpolateColor(warmth.value, [0, 1], [COLD.rim, WARM.rim]));

  const joy = useDerivedValue(() => (warmth.value > 0.985 ? 1 : 0));
  const awake = useDerivedValue(() => soft(0.2, 0.6, warmth.value));
  const sleeping = useDerivedValue(() => (awake.value < 0.08 ? 1 : 0));
  const looking = useDerivedValue(() => (awake.value < 0.08 || joy.value ? 0 : 1));
  const sad = useDerivedValue(() => 1 - soft(0.1, 0.4, warmth.value));
  const cheeks = useDerivedValue(() => soft(0.35, 0.9, warmth.value) * 0.75);
  const left = useDerivedValue(() => ({ x: 30.4, y: 43 - 5.4 * awake.value, width: 9.2, height: 10.8 * awake.value }));
  const right = useDerivedValue(() => ({ x: 60.4, y: 43 - 5.4 * awake.value, width: 9.2, height: 10.8 * awake.value }));
  const sparkle = useDerivedValue(() => looking.value * soft(0.7, 1, awake.value));
  const mouth = useDerivedValue(() => {
    const w = soft(0, 1, warmth.value);
    return Skia.PathBuilder.Make()
      .moveTo(43 - w * 3, 58 - w * 3)
      .quadTo(50, 52.5 + w * 14, 57 + w * 3, 58 - w * 3)
      .build();
  });

  return (
    <Canvas style={{ width: size * ROOM, height: size * ROOM }} pointerEvents="none">
      <Group transform={[{ scale: size / 100 }]}>
        <Circle cx={80} cy={80} r={78} opacity={glow}>
          <RadialGradient
            c={vec(80, 80)}
            r={78}
            colors={['rgba(255,206,120,1)', 'rgba(255,186,96,0.75)', 'rgba(255,170,80,0)']}
            positions={[0.4, 0.66, 1]}
          />
        </Circle>
        <Group transform={pose}>
          <Path path={HEART} color="rgba(58,30,48,0.3)" transform={[{ translateX: 2 }, { translateY: 5 }]} />
          <Felt tone={COLD} />
          <Path path={FROST} color="#ffffff" style="stroke" strokeWidth={1.8} strokeCap="round" opacity={0.9} />
          <Path path={SEAM} color={COLD.seam} style="stroke" strokeWidth={1.7} strokeCap="round">
            <DashPathEffect intervals={[5, 4.4]} />
          </Path>
          <Group clip={warm}>
            <Felt tone={WARM} />
            <Path path={SEAM} color={WARM.seam} style="stroke" strokeWidth={1.7} strokeCap="round">
              <DashPathEffect intervals={[5, 4.4]} />
            </Path>
          </Group>
          <Group clip={HEART} opacity={stitches}>
            <Path path={wave} color="#a5324a" style="stroke" strokeWidth={4.6} />
            <Path path={wave} color="#ffe9c9" style="stroke" strokeWidth={2.4} strokeCap="round">
              <DashPathEffect intervals={[5, 4.6]} />
            </Path>
          </Group>
          <Path path={HEART} color={rim} style="stroke" strokeWidth={3.4} strokeJoin="round" />

          <Oval x={18.5} y={48} width={13} height={8.4} color="#ffb7a6" opacity={cheeks} />
          <Oval x={68.5} y={48} width={13} height={8.4} color="#ffb7a6" opacity={cheeks} />
          <Path path={SAD} color={INK} style="stroke" strokeWidth={2.2} strokeCap="round" opacity={sad} />
          <Path path={ASLEEP} color={INK} style="stroke" strokeWidth={3} strokeCap="round" opacity={sleeping} />
          <Path path={JOY} color={INK} style="stroke" strokeWidth={3.4} strokeCap="round" opacity={joy} />
          <Group opacity={looking}>
            <Oval rect={left} color={INK} />
            <Oval rect={right} color={INK} />
            <Path path={SPARK} color="#ffffff" opacity={sparkle} />
          </Group>
          <Path path={mouth} color={INK} style="stroke" strokeWidth={3} strokeCap="round" />
        </Group>
      </Group>
    </Canvas>
  );
}
