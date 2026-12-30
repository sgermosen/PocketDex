import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { TIP } from '../icons/gestures.ts';
import { Icon } from '../icons/Icon.tsx';
import { Words } from '../text/Words.tsx';
import { colours } from '../theme/colours.ts';
import { Ink, useTheme } from '../theme/theme.tsx';
import { SHADOW, SPACE } from '../theme/tokens.ts';

export type Gesture =
  | { kind: 'tap' }
  | { kind: 'hold' }
  /** The finger travels by this distance. */
  | { kind: 'drag'; dx: number; dy: number }
  /** Rubs left and right, or wipes. */
  | { kind: 'rub'; width: number }
  /** Follows points, for example a ribbon. Pixels, seen from the start point. */
  | { kind: 'path'; points: ReadonlyArray<{ x: number; y: number }>; ms?: number };

export interface CoachMarkProps {
  gesture: Gesture;
  /** Where the finger starts, on a parent that is as wide as the screen. */
  at: { x: number; y: number };
  /** One short sentence below the hand. */
  text?: string;
  /** Points from `at` down to the sentence, when something large stands there. Default: right below the hand. */
  below?: number;
  size?: number;
  /** For screen readers when there is no text. */
  label?: string;
}

const NOTE = 260;
const EDGE = 12;
const LENGTH: Record<Gesture['kind'], number> = { tap: 1300, hold: 2200, drag: 1900, rub: 1700, path: 2600 };

/** A felt glove shows what to do. It never blocks a touch. */
export function CoachMark({ gesture, at, text, size = 92, below = size, label }: CoachMarkProps) {
  const { calm } = useTheme();
  const { width } = useWindowDimensions();
  const clock = useSharedValue(0);
  const ms = (gesture.kind === 'path' ? gesture.ms : undefined) ?? LENGTH[gesture.kind];
  useEffect(() => {
    clock.value = 0;
    clock.value = withDelay(
      250,
      withRepeat(withTiming(1, { duration: calm ? ms * 1.6 : ms, easing: Easing.linear }), -1),
    );
  }, [ms, calm, clock]);

  // plain numbers for the UI thread
  const way = useMemo(() => {
    switch (gesture.kind) {
      case 'drag':
        return [
          { x: 0, y: 0 },
          { x: gesture.dx, y: gesture.dy },
        ];
      case 'rub': {
        const w = gesture.width / 2;
        return [
          { x: -w, y: 0 },
          { x: w, y: -4 },
          { x: -w, y: 4 },
          { x: w, y: 0 },
          { x: -w, y: 0 },
        ];
      }
      case 'path':
        return gesture.points.map(({ x, y }) => ({ x, y }));
      default:
        return [{ x: 0, y: 0 }];
    }
  }, [gesture]);
  const kind = gesture.kind;

  const place = (t: number): { x: number; y: number } => {
    'worklet';
    if (way.length < 2) return way[0] ?? { x: 0, y: 0 };
    // touches down in the first fifth, lifts off in the last
    const along = Math.min(1, Math.max(0, (t - 0.18) / 0.62));
    const eased = kind === 'drag' ? along * along * (3 - 2 * along) : along;
    const at = eased * (way.length - 1);
    const i = Math.min(way.length - 2, Math.floor(at));
    const a = way[i]!;
    const b = way[i + 1]!;
    return { x: a.x + (b.x - a.x) * (at - i), y: a.y + (b.y - a.y) * (at - i) };
  };
  const pressed = (t: number): number => {
    'worklet';
    if (kind === 'tap') return t > 0.3 && t < 0.52 ? 1 : 0;
    if (kind === 'hold') return t > 0.16 && t < 0.84 ? 1 : 0;
    return t > 0.14 && t < 0.84 ? 1 : 0;
  };
  const tip = { x: (TIP.x / 48) * size, y: (TIP.y / 48) * size };
  const hand = useAnimatedStyle(() => {
    const t = clock.value;
    const p = place(t);
    const press = pressed(t);
    const edge = Math.min(1, t / 0.1, (1 - t) / 0.1);
    return {
      opacity: edge,
      transform: [
        { translateX: p.x - tip.x },
        { translateY: p.y - tip.y + (press ? 0 : 10) },
        { rotate: '-8deg' },
        { scale: press ? 0.93 : 1 },
      ],
    };
  });
  const ring = useAnimatedStyle(() => {
    const t = clock.value;
    const p = place(t);
    const press = pressed(t);
    const grow =
      kind === 'tap'
        ? Math.min(1, Math.max(0, (t - 0.3) / 0.35))
        : kind === 'hold'
          ? Math.min(1, Math.max(0, (t - 0.16) / 0.68))
          : 0.35;
    return {
      opacity: kind === 'tap' ? (t > 0.3 ? 0.85 * (1 - grow) : 0) : press * 0.7,
      transform: [{ translateX: p.x - 34 }, { translateY: p.y - 34 }, { scale: 0.35 + grow * 0.9 }],
    };
  });

  return (
    <View
      style={[styles.anchor, { left: at.x, top: at.y }]}
      pointerEvents="none"
      accessible
      accessibilityLabel={text ?? label ?? ''}
      testID="glove"
    >
      <Animated.View style={[styles.ring, ring]} />
      <Animated.View style={[styles.hand, hand]}>
        <Icon name="pointing-hand" size={size} />
      </Animated.View>
      {text ? (
        // the note stays on the screen, also when the hand is near the edge
        <View
          style={[
            styles.note,
            { top: below, left: Math.min(width - EDGE - NOTE - at.x, Math.max(EDGE - at.x, -NOTE / 2)) },
          ]}
        >
          <Ink value={colours.ink}>
            <Words kind="strong" align="center">
              {text}
            </Words>
          </Ink>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: { position: 'absolute', width: 0, height: 0 },
  hand: { position: 'absolute', left: 0, top: 0 },
  ring: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 5,
    borderColor: colours.honey,
    backgroundColor: 'rgba(255,214,120,0.35)',
  },
  note: {
    position: 'absolute',
    width: NOTE,
    paddingHorizontal: SPACE.normal,
    paddingVertical: SPACE.small,
    borderRadius: 18,
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: colours.paperEdge,
    boxShadow: SHADOW.float,
  },
});
