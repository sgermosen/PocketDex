import { StyleSheet } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import type { Line } from '../hanging.ts';
import type { Room } from '../room.ts';

/** Cords from one edge of the screen to the other, for everything that hangs. */
export function Cords({ room: { width, height, scale }, lines }: { room: Room; lines: readonly Line[] }) {
  const thick = Math.max(1, scale);
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      {lines.map(({ y, sag }) => {
        const way = (up: number): string => `M-4 ${y - up}Q${width / 2} ${y + sag * 2 - up} ${width + 4} ${y - up}`;
        return (
          <G key={y}>
            <Path d={way(0)} fill="none" stroke="#3b2440" strokeWidth={5 * thick} />
            <Path d={way(0.6 * thick)} fill="none" stroke="#c98a52" strokeWidth={2.2 * thick} />
          </G>
        );
      })}
    </Svg>
  );
}
