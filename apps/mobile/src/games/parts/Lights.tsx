import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { glide, useTheme } from '../../ui/index.ts';
import type { Spot } from '../room.ts';

export interface LightsProps {
  /** Middle of the toy that the hands play with. The string of lights hangs over it like a rainbow. */
  at: Spot;
  radius: number;
  /** One light for every step. What has worked is lit; nothing ever goes out again. */
  lit: readonly boolean[];
  /** Diameter of one bulb. */
  size?: number;
}

/** Degrees between two bulbs, and of the whole string. */
const GAP = 24;
const WIDEST = 170;

/** A small string of lights: how much is done, for everybody who cannot count yet. */
export function Lights({ at, radius, lit, size = 18 }: LightsProps) {
  const gap = Math.min(GAP, WIDEST / Math.max(1, lit.length - 1));
  const spread = gap * (lit.length - 1);
  const spot = (degrees: number, r = radius): Spot => {
    const angle = ((degrees - 90) * Math.PI) / 180;
    return { x: at.x + Math.cos(angle) * r, y: at.y + Math.sin(angle) * r };
  };
  const [from, to] = [spot(-spread / 2 - gap * 0.7), spot(spread / 2 + gap * 0.7)];
  const side = (radius + size) * 2;
  const corner = { x: at.x - side / 2, y: at.y - side / 2 };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <Svg
        width={side}
        height={side}
        viewBox={`${corner.x} ${corner.y} ${side} ${side}`}
        style={{ position: 'absolute', left: corner.x, top: corner.y }}
      >
        <Path
          d={`M${from.x} ${from.y}A${radius} ${radius} 0 0 1 ${to.x} ${to.y}`}
          fill="none"
          stroke="#7b4822"
          strokeWidth={3}
          strokeLinecap="round"
        />
      </Svg>
      <Bulbs spots={lit.map((_, i) => spot(i * gap - spread / 2))} lit={lit} size={size} />
    </View>
  );
}

/** Only the bulbs, wherever they are. */
export const Bulbs = ({ spots, lit, size }: { spots: readonly Spot[]; lit: readonly boolean[]; size: number }) =>
  spots.map(({ x, y }, i) => <Bulb key={i} x={x} y={y} on={lit[i] ?? false} size={size} />);

function Bulb({ x, y, on, size }: Spot & { on: boolean; size: number }) {
  const { calm } = useTheme();
  const light = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    light.value = glide(on ? 1 : 0, calm, 'pop');
  }, [on, calm, light]);
  const bright = useAnimatedStyle(() => ({ opacity: light.value, transform: [{ scale: 0.7 + light.value * 0.3 }] }));
  const place = { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2 };
  return (
    <>
      <View style={[styles.bulb, styles.dark, place]} />
      <Animated.View style={[styles.bulb, styles.lit, place, bright]} />
    </>
  );
}

const styles = StyleSheet.create({
  bulb: { position: 'absolute', borderWidth: 2.5 },
  dark: { backgroundColor: '#e9dfd3', borderColor: '#7b4822', boxShadow: 'inset 2px 2px 0px rgba(255,255,255,0.8)' },
  lit: {
    backgroundColor: '#ffd560',
    borderColor: '#b86a12',
    boxShadow: 'inset 2px 2px 0px rgba(255,255,255,0.95), 0px 0px 14px 5px rgba(255,196,84,0.9)',
  },
});
