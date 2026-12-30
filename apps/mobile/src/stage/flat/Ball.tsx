import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { RoundGlass } from '../../fx/RoundGlass.tsx';
import { colours, mix } from '../../ui/index.ts';
import type { Margins, Screen } from '../camera/shots.ts';
import { freeArea } from '../camera/shots.ts';
import type { FlatView } from './flat.ts';

const RIM = 7;
/** Height of the foot below the glass, in radii. */
const FOOT = 0.34;
const AIR = 24;

/** Where little room is left the foot stands behind the panel: everybody wants to see the world, and nobody the wood. */
export function footOf(view: FlatView, radiusM: number, screen: Screen, margins: Margins): { r: number; lift: number } {
  const r = radiusM * view.scale;
  const spare = freeArea(screen, margins).height / 2 - r;
  return { r, lift: Math.max(0, Math.min(r * FOOT, spare) / 2) };
}

/** The glass and the wooden foot around the globe that lies in the hand. */
export function Ball({ view, radiusM }: { view: FlatView; radiusM: number }) {
  const r = radiusM * view.scale;
  const box = 2 * (r + AIR);
  const middle = box / 2;
  const foot = r * FOOT;
  const high = middle + r * (1 + FOOT) + 10;
  /** The wood, seen from the front: it holds the glass like a hand, and is wide on the table. */
  const bottom = middle + r + foot - 6;
  const [side, down] = [r * 0.72, r * 0.694];
  const base = r * 0.84;
  const wood = [
    `M${middle - side} ${middle + down}A${r} ${r} 0 0 0 ${middle + side} ${middle + down}`,
    `L${middle + base} ${bottom - 12}Q${middle + base + 4} ${bottom} ${middle + base - 10} ${bottom}`,
    `H${middle - base + 10}Q${middle - base - 4} ${bottom} ${middle - base} ${bottom - 12}Z`,
  ].join('');
  const plate = { width: r * 0.52, height: Math.min(26, foot * 0.42) };
  /** Close to the glass: on a low screen something always lies on the lower part of the wood. */
  const plateAt = middle + r + plate.height / 2 + Math.min(12, foot * 0.16);
  return (
    <View style={{ position: 'absolute', left: view.x - middle, top: view.y - middle, width: box, height: high }}>
      <Svg width={box} height={high} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="flat-foot" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colours.woodDeep} />
            <Stop offset="0.62" stopColor={colours.wood} />
            <Stop offset="0.9" stopColor={mix(colours.wood, colours.woodDeep, 0.55)} />
          </LinearGradient>
        </Defs>
        <Ellipse cx={middle} cy={bottom} rx={base * 1.05} ry={9} fill={colours.ink} fillOpacity={0.24} />
        <Path d={wood} fill="url(#flat-foot)" stroke={mix(colours.woodDeep, colours.ink, 0.35)} strokeWidth={2.5} />
        <Rect
          x={middle - plate.width / 2}
          y={plateAt - plate.height / 2}
          width={plate.width}
          height={plate.height}
          rx={7}
          fill="#ffd777"
          stroke="#8f5a1c"
          strokeWidth={2}
        />
        <Path
          d={`M${middle} ${plateAt + 6.5}C${middle - 11} ${plateAt - 1} ${middle - 5} ${plateAt - 8} ${middle} ${plateAt - 3}C${middle + 5} ${plateAt - 8} ${middle + 11} ${plateAt - 1} ${middle} ${plateAt + 6.5}Z`}
          fill={colours.coral}
        />
        <RoundGlass middle={middle} r={r} rim={RIM} />
      </Svg>
    </View>
  );
}
