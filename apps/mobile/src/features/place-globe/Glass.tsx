/** The globe on the map, seen from above. It stands still in the middle, and the streets move below it: so no thumb covers the place that is being chosen. */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { colours, Icon, mix, SPRING, useTheme } from '../../ui/index.ts';
import { Meadow } from './Meadow.tsx';
import { heightOfTag, OwnTag, useRoomFor } from './parts.tsx';
import type { Size } from './placing.ts';
import { glassOf, RIM, wordsAt } from './placing.ts';

export interface GlassProps extends Size {
  /**
   * Where the globe ends already for a player with rules of its own: at this share of the way to the edge. The words stand at that line. Large
   * letters would cover the glass, they stand below the map.
   */
  own: { share: number; label: string } | null;
  /** 1 = a finger has the map. */
  held: SharedValue<number>;
  /** Somebody is on the way through the streets: a globe that lies where it stands already is only looked at. */
  searching: boolean;
  /** no = somebody is still looking for the place. now = it comes to stand in this moment. */
  stands: 'no' | 'now' | 'already';
  /** It stands, but without streets. */
  meadow: boolean;
}

/** What lies outside the glass is so much closer to white paper. */
export const PALER = 0.44;
/** So much of it as long as somebody is still looking for the place: the street with the known name may lie outside, and has to be read there. */
const SEARCHING = 0.45;
/** Room for the shadow and for the wave when it comes to stand. */
const AIR = 26;
/** The longest nickname fits into one line of this width, as long as the letters are not larger than usual. */
const WIDEST_NAME = 152;
const LIFT_MS = 240;
export const LANDS_MS = LIFT_MS + 210;

export function Glass({ width, height, own, held, searching, stands, meadow }: GlassProps) {
  const { calm } = useTheme();
  const { letters, largeLetters } = useRoomFor();
  const r = glassOf(Math.min(width, height)) / 2;
  /** 0 = held over the map, 1 = it stands. */
  const there = useSharedValue(stands === 'already' ? 1 : 0);
  const lift = useSharedValue(0);
  const wave = useSharedValue(0);
  useEffect(() => {
    if (stands === 'no') {
      there.value = 0;
      return;
    }
    // whoever comes back from another screen does not see it come down once more
    if (stands === 'already' || there.value === 1) return;
    there.value = withDelay(calm ? 0 : LIFT_MS, withTiming(1, { duration: 320 }));
    if (calm) return;
    lift.value = withSequence(
      withTiming(1, { duration: LIFT_MS, easing: Easing.out(Easing.quad) }),
      withSpring(0, SPRING.settle),
    );
    wave.value = withDelay(LANDS_MS, withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }));
  }, [stands, calm, there, lift, wave]);
  const thick = useSharedValue(searching ? SEARCHING : 1);
  useEffect(() => {
    thick.value = withTiming(searching ? SEARCHING : 1, { duration: LIFT_MS });
  }, [searching, thick]);
  const green = useSharedValue(meadow ? 1 : 0);
  /** Once it has grown it stays, so that it can fade when the streets come. */
  const [grass, setGrass] = useState(meadow);
  if (meadow && !grass) setGrass(true);
  useEffect(() => {
    green.value = withTiming(meadow ? 1 : 0, { duration: 500 });
  }, [meadow, green]);

  const dome = useAnimatedStyle(() => ({ transform: [{ scale: 1 + lift.value * 0.12 }] }));
  const lit = useAnimatedStyle(() => ({ opacity: there.value }));
  const veil = useAnimatedStyle(() => ({ opacity: thick.value }));
  const grown = useAnimatedStyle(() => ({ opacity: there.value * green.value }));
  const ring = useAnimatedStyle(() => ({
    opacity: wave.value === 0 ? 0 : (1 - wave.value) * 0.8,
    transform: [{ scale: 1 + wave.value * 0.22 }],
  }));
  const pin = useAnimatedStyle(() => ({ transform: [{ translateY: -10 * Math.max(held.value, lift.value) }] }));
  const spot = useAnimatedStyle(() => ({ opacity: 0.32 + 0.4 * Math.max(held.value, lift.value) }));
  if (r <= 0) return null;

  /** The pin of a tablet is seen from further away. */
  const large = r > 170 ? 1.4 : r < 90 ? 0.85 : 1;
  const readable = Math.max(1, large);
  const tag = {
    firstLine: heightOfTag(readable * letters, 1),
    all: heightOfTag(readable * letters, large > 1 ? 1 : 2),
  };
  const box = 2 * (r + AIR);
  const middle = box / 2;
  const place = { left: width / 2 - middle, top: height / 2 - middle, width: box, height: box };
  const at = (degrees: number, share: number): string => {
    const angle = (degrees * Math.PI) / 180;
    return `${middle + Math.cos(angle) * r * share} ${middle + Math.sin(angle) * r * share}`;
  };
  return (
    <View style={[StyleSheet.absoluteFill, styles.untouched]} aria-hidden>
      <Animated.View style={[StyleSheet.absoluteFill, veil]}>
        <Svg width={width} height={height}>
          <Path
            d={`M0 0H${width}V${height}H0Z${circle(width / 2, height / 2, r)}`}
            fillRule="evenodd"
            fill={colours.paperLight}
            fillOpacity={PALER}
          />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.layer, place, dome]}>
        <Animated.View style={[StyleSheet.absoluteFill, grown]}>
          {grass ? <Meadow side={box} r={r - RIM / 2} /> : null}
        </Animated.View>
        <Svg width={box} height={box} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="glass-body" cx="0.4" cy="0.34" r="0.68">
              <Stop offset="0" stopColor="#ffffff" stopOpacity={0.2} />
              <Stop offset="0.45" stopColor="#ffffff" stopOpacity={0.02} />
              <Stop offset="0.8" stopColor="#bcd3f5" stopOpacity={0.06} />
              <Stop offset="1" stopColor="#6f95d6" stopOpacity={0.3} />
            </RadialGradient>
          </Defs>
          {[13, 9, 5].map((wide) => (
            <Circle
              key={wide}
              cx={middle + 1.5}
              cy={middle + 4}
              r={r}
              fill="none"
              stroke={colours.ink}
              strokeOpacity={0.07}
              strokeWidth={RIM + wide}
            />
          ))}
          <Circle cx={middle} cy={middle} r={r} fill="url(#glass-body)" testID="place-glass" />
          {own === null ? null : (
            <G>
              <Path
                d={`${circle(middle, middle, r)}${circle(middle, middle, r * own.share)}`}
                fillRule="evenodd"
                fill={colours.paperLight}
                fillOpacity={searching ? PALER * SEARCHING : 0.4}
              />
              <Circle
                cx={middle}
                cy={middle}
                r={r * own.share}
                fill="none"
                stroke={colours.honeyDeep}
                strokeWidth={3}
                strokeDasharray="7 7"
                strokeLinecap="round"
              />
            </G>
          )}
          <Circle
            cx={middle}
            cy={middle}
            r={r}
            fill="none"
            stroke={mix(colours.navy, colours.ink, 0.4)}
            strokeWidth={RIM}
          />
          <Circle cx={middle} cy={middle} r={r} fill="none" stroke={colours.navy} strokeWidth={RIM - 2.5} />
          <Circle
            cx={middle}
            cy={middle}
            r={r}
            fill="none"
            stroke="#f4dfae"
            strokeWidth={1.8}
            strokeDasharray="6.5 5.5"
            strokeLinecap="round"
          />
          <Path
            d={`M${at(197, 0.87)}A${r * 0.87} ${r * 0.87} 0 0 1 ${at(243, 0.87)}`}
            stroke="#ffffff"
            strokeOpacity={0.85}
            strokeWidth={Math.max(5, r * 0.055)}
            strokeLinecap="round"
            fill="none"
          />
          <Path
            d={`M${at(253, 0.87)}A${r * 0.87} ${r * 0.87} 0 0 1 ${at(258, 0.87)}`}
            stroke="#ffffff"
            strokeOpacity={0.85}
            strokeWidth={Math.max(5, r * 0.055)}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
        <Animated.View style={[StyleSheet.absoluteFill, lit]}>
          <Svg width={box} height={box}>
            <Defs>
              <RadialGradient id="glass-light" cx="0.5" cy="0.5" r="0.5">
                <Stop offset="0" stopColor="#ffdf8c" stopOpacity={0.62} />
                <Stop offset="0.55" stopColor="#ffd77a" stopOpacity={0.2} />
                <Stop offset="1" stopColor="#ffd77a" stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={middle} cy={middle} r={r - RIM / 2} fill="url(#glass-light)" />
          </Svg>
        </Animated.View>
        {own && !largeLetters ? (
          <View style={[styles.own, { top: middle + wordsAt(2 * r, own.share, tag) }]}>
            <OwnTag size={readable} maxWidth={Math.max(WIDEST_NAME * letters, 2 * r)}>
              {large > 1 ? own.label : inTwoLines(own.label)}
            </OwnTag>
          </View>
        ) : null}
      </Animated.View>
      <Animated.View style={[styles.layer, place, ring]}>
        <Svg width={box} height={box}>
          <Circle cx={middle} cy={middle} r={r} fill="none" stroke={colours.honey} strokeWidth={5} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.layer, { left: width / 2 - 12 * large, top: height / 2 - 6 * large }, spot]}>
        <Svg width={24 * large} height={12 * large} viewBox="0 0 24 12">
          <Ellipse cx={12} cy={6} rx={9} ry={4} fill={colours.ink} />
        </Svg>
      </Animated.View>
      <Animated.View
        style={[styles.layer, { left: width / 2 - (PIN.width / 2) * large, top: height / 2 - PIN.height * large }, pin]}
      >
        <Svg width={PIN.width * large} height={PIN.height * large} viewBox={`0 0 ${PIN.width} ${PIN.height}`}>
          <Path d={PIN.shape} fill={colours.paperLight} stroke={colours.navy} strokeWidth={3} strokeLinejoin="round" />
        </Svg>
        <View style={[styles.layer, { left: 9 * large, top: 7 * large }]}>
          <Icon name="home" size={30 * large} />
        </View>
      </Animated.View>
    </View>
  );
}

/** On a phone the name has a line of its own. So the box is only as wide as its words, and the ring stays free. */
const inTwoLines = (label: string): string => label.replace(/ (?=[^ ]*$)/, '\n');
const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** Its tip is exactly the middle. */
const PIN = {
  width: 48,
  height: 58,
  shape: 'M24 56C20 48 3 39 3 23A21 21 0 0 1 45 23C45 39 28 48 24 56Z',
} as const;

const styles = StyleSheet.create({
  untouched: { pointerEvents: 'none' },
  layer: { position: 'absolute' },
  own: { position: 'absolute', left: 0, right: 0 },
});
