import type { RealmTheme } from '@game/core';
import { memo, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { mix } from '../../ui/index.ts';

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
          <Path key={d} d={d} fill={fill} stroke={mix(fill, '#fff8ea', light)} strokeWidth={5} />
        ))}
      </Svg>
    </View>
  );
});

const styles = StyleSheet.create({ sky: { position: 'absolute', left: 0, right: 0, top: 0 } });
