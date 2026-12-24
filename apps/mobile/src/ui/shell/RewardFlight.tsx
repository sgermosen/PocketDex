import { memo, useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Icon } from '../icons/Icon.tsx';
import { useTheme } from '../theme/theme.tsx';
import type { FlyingThing } from './flights.ts';
import { landed, setFlightScreen, useFlights } from './flights.ts';

const SIZE = 40;

/** Pops out, hangs in the air for a blink and dives into the HUD on a curve. */
const Flying = memo(function Flying({ thing }: { thing: FlyingThing }) {
  const { calm } = useTheme();
  const way = useSharedValue(0);
  useEffect(() => {
    const done = (): void => landed(thing);
    way.value = withDelay(
      calm ? 0 : thing.turn * 55,
      withTiming(1, { duration: calm ? 420 : 780, easing: Easing.linear }, () => {
        'worklet';
        scheduleOnRN(done);
      }),
    );
  }, [thing, calm, way]);

  // every piece takes its own way: golden angle, so that they never cover each other
  const angle = thing.turn * 2.4;
  const far = 44 + (thing.turn % 4) * 15;
  const outX = thing.from.x + Math.cos(angle) * far * 1.2;
  const outY = thing.from.y + Math.sin(angle) * far - 18;
  const { x: toX, y: toY } = thing.at;
  const { x: startX, y: startY } = thing.from;
  const style = useAnimatedStyle(() => {
    const t = way.value;
    if (calm)
      return {
        opacity: Math.sin(Math.PI * t),
        transform: [{ translateX: startX - SIZE / 2 }, { translateY: startY - SIZE / 2 - 30 * t }, { scale: 1 }],
      };
    const out = Math.min(1, t / 0.32);
    const pop = 1 - (1 - out) ** 3;
    const dive = Math.max(0, (t - 0.32) / 0.68);
    const speed = dive * dive * (1.7 - 0.7 * dive);
    const x = startX + (outX - startX) * pop;
    const y = startY + (outY - startY) * pop;
    // swings out to the side before it dives
    const bend = Math.sin(Math.PI * speed) * (toX > startX ? -38 : 38);
    return {
      opacity: t <= 0 ? 0 : 1,
      transform: [
        { translateX: x + (toX - x) * speed + bend - SIZE / 2 },
        { translateY: y + (toY - y) * speed - SIZE / 2 },
        { rotate: `${(1 - speed) * Math.sin(t * 9 + angle) * 16}deg` },
        { scale: (0.4 + 0.75 * pop) * (1 - speed * 0.42) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.thing, style]}>
      <Icon name={thing.icon} size={SIZE} />
    </Animated.View>
  );
});

/** Layer above everything, mounted once by App.tsx. */
export function RewardFlights() {
  const { width, height } = useWindowDimensions();
  const flying = useFlights((state) => state.flying);
  useEffect(() => setFlightScreen({ width, height }), [width, height]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      {flying.map((thing) => (
        <Flying key={thing.id} thing={thing} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  thing: { position: 'absolute', left: 0, top: 0, width: SIZE, height: SIZE, opacity: 0 },
});
