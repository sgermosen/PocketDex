import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { Sparkles } from '../fx/index.ts';
import { colours, mix, useTheme } from '../ui/index.ts';

const RAYS = 9;
/** Radius of the white light right behind the sticker, which has 20. */
const GLOW = 36;
/** Times as wide as somebody. */
const WIDE = 2.5;
const TURN_MS = 48_000;

/** Wedges from the middle to the rim of a circle with the radius 50. */
const wedges = (from: number): string =>
  Array.from({ length: RAYS }, (_, i) => {
    const edge = (share: number): string => {
      const turn = ((i + share) / RAYS) * Math.PI * 2;
      return `${(50 + 50 * Math.sin(turn)).toFixed(2)} ${(50 - 50 * Math.cos(turn)).toFixed(2)}`;
    };
    return `M50 50 L${edge(from)} L${edge(from + 0.3)} Z`;
  }).join(' ');
const FIRST = wedges(0);
const SECOND = wedges(0.5);

/** The colours of a new friend shine around its sticker, as if somebody had opened a door behind it. `size` is the width of the sticker. */
export function Halo({ tint, size }: { tint: readonly [string, string]; size: number }) {
  const { calm } = useTheme();
  const scope = `h${useId().replace(/\W/g, '')}`;
  const turn = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    turn.value = withRepeat(withTiming(360, { duration: TURN_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(turn);
  }, [calm, turn]);
  const slowly = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));

  const width = size * WIDE;
  const place = {
    position: 'absolute',
    left: (size - width) / 2,
    top: (size - width) / 2,
    width,
    height: width,
  } as const;
  const light = (id: string, colour: string, most: number, reach = 50) => (
    <RadialGradient id={`${scope}${id}`} cx="50" cy="50" r={reach} gradientUnits="userSpaceOnUse">
      <Stop offset="0.35" stopColor={colour} stopOpacity={most} />
      <Stop offset="1" stopColor={colour} stopOpacity={0} />
    </RadialGradient>
  );
  return (
    <View style={place} pointerEvents="none" aria-hidden>
      <Animated.View
        style={StyleSheet.absoluteFill}
        entering={calm ? FadeIn.duration(500) : ZoomIn.springify().damping(15).stiffness(120)}
      >
        <Animated.View style={[StyleSheet.absoluteFill, slowly]}>
          <Svg width={width} height={width} viewBox="0 0 100 100">
            <Defs>
              {light('a', mix(tint[0], '#ffffff', 0.35), 0.9)}
              {light('b', mix(tint[1], '#ffffff', 0.35), 0.9)}
              {light('c', colours.paperLight, 1, GLOW)}
            </Defs>
            <Path d={FIRST} fill={`url(#${scope}a)`} />
            <Path d={SECOND} fill={`url(#${scope}b)`} />
            <Circle cx="50" cy="50" r={GLOW} fill={`url(#${scope}c)`} />
          </Svg>
        </Animated.View>
      </Animated.View>
      <Sparkles share={0.7} tints={['#ffffff', colours.honey, ...tint]} />
    </View>
  );
}
