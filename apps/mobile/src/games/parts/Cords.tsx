import { StyleSheet } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import type { Line } from '../hanging.ts';
import type { Room } from '../room.ts';

/** Cords from one edge of the screen to the other, for everything that hangs. */
export const Cords = ({ room: { width, height }, lines }: { room: Room; lines: readonly Line[] }) => (
  <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
    {lines.map(({ y, sag }) => {
      const way = (up: number): string => `M-4 ${y - up}Q${width / 2} ${y + sag * 2 - up} ${width + 4} ${y - up}`;
      return (
        <G key={y}>
          <Path d={way(0)} fill="none" stroke="#3b2440" strokeWidth={5} />
          <Path d={way(0.6)} fill="none" stroke="#c98a52" strokeWidth={2.2} />
        </G>
      );
    })}
  </Svg>
);
