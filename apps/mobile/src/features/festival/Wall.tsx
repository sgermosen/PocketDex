import { StatusBar } from 'expo-status-bar';
import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { curve, poly } from '../../ui/icons/draw.ts';
import { mix, SPACE, TOUCH, useRoom } from '../../ui/index.ts';
import { PAPER, signsOn } from './on-paper.ts';
import { rays } from './prints/press.ts';
import type { Inks } from './prints/print.ts';

/** Below this width the poster covers nearly the whole wall, and nobody would see the rays. */
const WIDE = 700;

/** Where the poster hangs: the sky of the festival from top to bottom, with a string of pennants. Nothing of the 3D picture shines through. */
export function Wall({
  sky,
  inks,
  children,
}: {
  sky: readonly [string, string];
  inks: Inks;
  children: React.ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const room = useRoom();
  const top = insets.top + room.top + SPACE.small;
  const beams = useMemo(
    () => (width >= WIDE ? rays(width / 2, height * 0.3, 0, height, 30, { turn: 3 }) : ''),
    [width, height],
  );
  return (
    <View
      style={[
        styles.wall,
        { backgroundColor: sky[0], backgroundImage: `linear-gradient(180deg, ${sky[0]}, ${sky[1]})` },
      ]}
    >
      <StatusBar style={signsOn(sky[0])} />
      <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
        {beams ? (
          <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            <Path d={beams} fill={PAPER} opacity={0.08} />
          </Svg>
        ) : null}
        <View style={[styles.string, { top }]}>
          <Pennants width={width} inks={inks} />
        </View>
      </View>
      {children}
    </View>
  );
}

/** About so wide is one pennant with its air. */
const STEP = 34;
const SAG = 16;
function Pennants({ width, inks }: { width: number; inks: Inks }) {
  const colours = [inks.second, PAPER, inks.third];
  const many = Math.round(width / STEP);
  const hang = (x: number): number => 6 + SAG * (1 - ((2 * x) / width - 1) ** 2);
  const rope = curve(Array.from({ length: 9 }, (_, i) => [(width * i) / 8, hang((width * i) / 8)] as const));
  return (
    <Svg width={width} height={TOUCH} viewBox={`0 0 ${width} ${TOUCH}`}>
      <Path d={rope} fill="none" stroke={mix(inks.key, PAPER, 0.35)} strokeWidth={2} />
      {colours.map((colour, which) => (
        <Path
          key={colour}
          d={Array.from({ length: many }, (_, i) => {
            const x = ((i + 0.5) * width) / many;
            const y = hang(x);
            return i % colours.length === which
              ? poly(
                  [
                    [x - 11, y],
                    [x + 11, y],
                    [x, y + 24],
                  ],
                  2,
                )
              : '';
          }).join('')}
          fill={colour}
          stroke={inks.key}
          strokeWidth={1.6}
        />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  wall: { flex: 1 },
  string: { position: 'absolute', left: 0 },
});
