import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useTheme } from '../../ui/index.ts';

export interface Spot {
  x: number;
  y: number;
}
export interface LightRunProps {
  from: Spot;
  to: Spot;
  /** 0 = nothing, 1 = the light has arrived. */
  reach: number;
  /** Which way the string of lights leans. */
  bend: number;
}

const BEADS = 11;

/** Light runs like beads on a string from a thumb into the lantern. */
export function LightRun({ from, to, reach, bend }: LightRunProps) {
  const { calm } = useTheme();
  const far = useSharedValue(0);
  const flow = useSharedValue(0);
  useEffect(() => {
    far.value = withTiming(reach, { duration: reach > 0 ? 620 : 260, easing: Easing.out(Easing.quad) });
  }, [reach, far]);
  useEffect(() => {
    if (calm) return;
    flow.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1);
    return () => {
      flow.value = 0;
    };
  }, [calm, flow]);
  const middle = { x: (from.x + to.x) / 2 + bend, y: (from.y + to.y) / 2 };
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      {Array.from({ length: BEADS }, (_, i) => {
        const t = (i + 0.5) / BEADS;
        const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
        return (
          <Bead
            key={i}
            at={{ x: a * from.x + b * middle.x + c * to.x, y: a * from.y + b * middle.y + c * to.y }}
            t={t}
            far={far}
            flow={flow}
          />
        );
      })}
    </View>
  );
}

function Bead({ at, t, far, flow }: { at: Spot; t: number; far: SharedValue<number>; flow: SharedValue<number> }) {
  const size = 22 - t * 8;
  const style = useAnimatedStyle(() => {
    const on = Math.min(1, Math.max(0, (far.value - t) * BEADS + 1));
    // a brighter wave travels towards the lantern
    const wave = 0.5 + 0.5 * Math.cos((t * 2 - flow.value) * Math.PI * 2);
    return { opacity: on * (0.55 + wave * 0.45), transform: [{ scale: on * (0.75 + wave * 0.45) }] };
  });
  return (
    <Animated.View
      style={[
        styles.bead,
        { left: at.x - size / 2, top: at.y - size / 2, width: size, height: size, borderRadius: size / 2 },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  bead: {
    position: 'absolute',
    backgroundColor: '#fff3cf',
    boxShadow: '0px 0px 12px 4px rgba(255,190,80,0.75)',
  },
});
