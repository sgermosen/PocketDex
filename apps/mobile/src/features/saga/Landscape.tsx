import type { RealmDef, RealmTheme } from '@game/core';
import { Image } from 'expo-image';
import { memo, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { mix, usePicture } from '../../ui/index.ts';
import { luminance } from '../../ui/theme/colour-math.ts';

export interface LandscapeProps {
  theme: RealmTheme;
  width: number;
  height: number;
  /** Where the ground begins. */
  sky: number;
}

/** From one crest to the next. */
const HILL = 330;

/** A soft crest from one side to the other, and everything below it. `side` 1 = higher on the right. */
function hill(width: number, top: number, bottom: number, side: 1 | -1): string {
  const swing = Math.min(46, width * 0.1);
  const [left, right] = [top + side * swing * 0.6, top - side * swing * 0.6];
  return `M0 ${left}C${width * 0.3} ${left - swing} ${width * 0.62} ${right + swing} ${width} ${right}V${bottom}H0Z`;
}

/** The sky of a globe, and one soft hill behind the other as far as the way goes. */
export const Landscape = memo(function Landscape({ theme, width, height, sky }: LandscapeProps) {
  const { ground, groundAlt } = theme;
  const [top, bottom] = theme.sky;
  const hills = useMemo(() => {
    const far = { d: hill(width, sky - 64, height, -1), fill: mix(groundAlt, bottom, 0.45), light: 0.3 };
    const count = Math.max(2, Math.ceil((height - sky) / HILL));
    const near = Array.from({ length: count }, (_, i) => ({
      d: hill(width, sky + i * HILL, height, i % 2 ? -1 : 1),
      fill: i % 2 ? groundAlt : ground,
      light: 0.4,
    }));
    return [far, ...near];
  }, [width, height, sky, ground, groundAlt, bottom]);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <View style={[styles.sky, { height: sky + 60, backgroundImage: `linear-gradient(180deg, ${top}, ${bottom})` }]} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {hills.map(({ d, fill, light }) => (
          <Path
            key={d}
            d={d}
            fill={fill}
            stroke={mix(fill, '#fff8ea', luminance(fill) < 0.2 ? light / 2 : light)}
            strokeWidth={5}
          />
        ))}
      </Svg>
    </View>
  );
});

/** What stands on the ground of a globe. Boats need water, and there is none beside the way. */
export const thingsOf = ({ props }: RealmDef): string[] => props.flatMap(({ id, on }) => (on === 'water' ? [] : [id]));

/** One of these things, on its shadow. */
export function Thing({ id, size, x, y }: { id: string; size: number; x: number; y: number }) {
  const source = usePicture(id);
  if (!source) return null;
  return (
    <View style={[styles.thing, { left: x, top: y, width: size, height: size }]} pointerEvents="none" aria-hidden>
      <View style={styles.shade} />
      <Image source={source} style={{ width: size, height: size }} contentFit="contain" contentPosition="bottom" />
    </View>
  );
}

/** In front of everything, like in a puppet theatre: the hill on which the big step lies. */
export function FrontHill({ theme, height }: { theme: RealmTheme; height: number }) {
  const { width } = useWindowDimensions();
  const felt = mix(theme.ground, theme.groundAlt, 0.5);
  const crest = `M0 26C${width * 0.24} 4 ${width * 0.42} 6 ${width * 0.6} 16S${width * 0.9} 26 ${width} 12`;
  return (
    <View style={[styles.front, { height: height + RISE }]} pointerEvents="none" aria-hidden>
      <Svg width={width} height={height + RISE}>
        <Path d={crest} stroke="#4a2a12" strokeOpacity={0.16} strokeWidth={9} fill="none" />
        <Path
          d={`${crest}V${height + RISE}H0Z`}
          fill={mix(felt, '#5a3418', 0.14)}
          stroke={mix(felt, '#fff8ea', luminance(felt) < 0.2 ? 0.18 : 0.35)}
          strokeWidth={4}
        />
      </Svg>
    </View>
  );
}
/** Its crest reaches a little over the end of the way. */
const RISE = 26;

const styles = StyleSheet.create({
  thing: { position: 'absolute' },
  shade: {
    position: 'absolute',
    left: '14%',
    right: '14%',
    bottom: -4,
    height: 14,
    borderRadius: 40,
    backgroundColor: 'rgba(60,32,14,0.2)',
  },
  front: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  sky: { position: 'absolute', left: 0, right: 0, top: 0 },
});
