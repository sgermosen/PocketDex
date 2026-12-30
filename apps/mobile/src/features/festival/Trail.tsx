import { memo } from 'react';
import Svg, { Path } from 'react-native-svg';
import { mix } from '../../ui/index.ts';
import { PAPER } from './PosterPaper.tsx';
import type { Inks } from './prints/print.ts';

export interface TrailProps {
  /** Path data. */
  line: string;
  width: number;
  height: number;
  /** The highest point of the path data that can be seen. */
  top?: number;
  /** Points of the path data in one point of the screen. */
  scale?: number;
  inks: Inks;
  accent: string;
}

/** The way through the festival: a ribbon of sand with a dotted line in its middle. */
export const Trail = memo(function Trail({ line, width, height, top = 0, scale = 1, inks, accent }: TrailProps) {
  const same = { d: line, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={width} height={height} viewBox={`0 ${top} ${width / scale} ${height / scale}`} aria-hidden>
      <Path {...same} stroke={inks.key} strokeWidth={25 / scale} />
      <Path {...same} stroke={mix(accent, PAPER, 0.58)} strokeWidth={20.4 / scale} />
      <Path {...same} stroke={inks.key} strokeWidth={3 / scale} strokeDasharray={[0.1, 10 / scale]} />
    </Svg>
  );
});
