/** What a globe is, in one picture: a glass over a few streets. Inside it they are full of colour, and outside they go on as they are. */
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { colours } from '../../ui/index.ts';

/** The drawing is 320 x 214. */
const SHAPE = 320 / 214;
/** Where the glass stands on the ground. */
const FOOT = { x: 160, y: 150, rx: 98, ry: 36 } as const;
const STREETS = 'M-6 128L112 150L214 206M-4 178L108 138L186 96M100 212L176 146L330 118M196 100L238 150L322 178';

export function OverTheStreets({ width }: { width: number }) {
  const { x, y, rx, ry } = FOOT;
  return (
    <Svg width={width} height={width / SHAPE} viewBox="0 0 320 214" aria-hidden>
      <Defs>
        <ClipPath id="over-ground">
          <Ellipse cx={x} cy={y + 4} rx={154} ry={58} />
        </ClipPath>
        <ClipPath id="over-inside">
          <Ellipse cx={x} cy={y} rx={rx} ry={ry} />
        </ClipPath>
        <LinearGradient id="over-glass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#ffffff" stopOpacity={0.55} />
          <Stop offset="0.45" stopColor="#dbe8ff" stopOpacity={0.12} />
          <Stop offset="1" stopColor="#9dbdf0" stopOpacity={0.34} />
        </LinearGradient>
      </Defs>

      <G clipPath="url(#over-ground)">
        <Ellipse cx={x} cy={y + 4} rx={154} ry={58} fill="#f3e6c9" />
        <Path d={STREETS} stroke="#e3d0a8" strokeWidth={15} fill="none" />
        <Path d={STREETS} stroke="#fffaf0" strokeWidth={11} fill="none" />
        {/* outside everything is still there, only quieter */}
        <House x={34} y={150} size={0.8} wall="#eaddc3" side="#dccbaa" roof="#d3bd95" />
        <House x={286} y={150} size={0.8} wall="#eaddc3" side="#dccbaa" roof="#d3bd95" />
        <House x={262} y={194} size={0.9} wall="#eaddc3" side="#dccbaa" roof="#d3bd95" />
        <House x={64} y={198} size={0.9} wall="#eaddc3" side="#dccbaa" roof="#d3bd95" />
      </G>

      <Ellipse cx={x + 3} cy={y + 7} rx={rx + 5} ry={ry + 4} fill={colours.ink} opacity={0.16} />
      <G clipPath="url(#over-inside)">
        <Ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#cbe0a2" />
        <Path d="M54 176Q120 156 150 176T262 186L262 210H54Z" fill="#a4d5ea" />
        <Path d={STREETS} stroke="#cf9f4a" strokeWidth={16} fill="none" />
        <Path d={STREETS} stroke="#ffe3a3" strokeWidth={12} fill="none" />
      </G>
      <Tree x={92} y={142} size={0.8} />
      <Tree x={226} y={138} size={0.9} />
      <House x={124} y={134} size={0.9} wall="#fbdc9c" side="#e9b96a" roof={colours.coral} />
      <House x={199} y={136} size={0.82} wall="#f6c9b0" side="#dfa184" roof={colours.teal} />
      <House x={161} y={158} size={1.35} wall="#fff1cf" side="#f0cf93" roof={colours.navy} lit />
      <House x={208} y={168} size={0.95} wall="#d9e6f7" side="#aec6e4" roof="#e8a02f" />
      <Tree x={121} y={170} size={1} />

      <Path
        d={`M${x - rx} ${y}V104A${rx} 92 0 0 1 ${x + rx} 104V${y}A${rx} ${ry} 0 0 1 ${x - rx} ${y}Z`}
        fill="url(#over-glass)"
      />
      <Path
        d={`M${x - rx} ${y}V104A${rx} 92 0 0 1 ${x + rx} 104V${y}`}
        stroke="#ffffff"
        strokeOpacity={0.9}
        strokeWidth={3}
        fill="none"
      />
      <Path
        d="M80 92Q88 48 124 30"
        stroke="#ffffff"
        strokeOpacity={0.85}
        strokeWidth={8}
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx={77} cy={110} r={4} fill="#ffffff" opacity={0.85} />
      <Path
        d={`M${x - rx} ${y}A${rx} ${ry} 0 0 0 ${x + rx} ${y}`}
        stroke="#26315e"
        strokeWidth={12}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d={`M${x - rx} ${y}A${rx} ${ry} 0 0 0 ${x + rx} ${y}`}
        stroke={colours.navy}
        strokeWidth={9}
        strokeLinecap="round"
        fill="none"
      />
      <Path
        d={`M${x - rx} ${y}A${rx} ${ry} 0 0 0 ${x + rx} ${y}`}
        stroke="#f4dfae"
        strokeWidth={2}
        strokeDasharray="7 6"
        strokeLinecap="round"
        fill="none"
      />
      <Circle cx={x} cy={12} r={8} fill={colours.wood} stroke={colours.woodDeep} strokeWidth={2.5} />
      {[
        [130, 62, 2.4],
        [186, 48, 3],
        [214, 84, 2.2],
        [104, 100, 2],
        [160, 88, 2.6],
      ].map(([sx, sy, r]) => (
        <Circle key={sx} cx={sx} cy={sy} r={r} fill={colours.honey} opacity={0.9} />
      ))}
    </Svg>
  );
}

interface HouseProps {
  x: number;
  y: number;
  size: number;
  wall: string;
  side: string;
  roof: string;
  /** Somebody is at home. */
  lit?: boolean;
}
/** Stands with its foot at x, y. */
const House = ({ x, y, size, wall, side, roof, lit = false }: HouseProps) => (
  <G transform={[size, 0, 0, size, x, y]}>
    <Path d="M-14 -16L2 -12V4L-14 -1Z" fill={wall} />
    <Path d="M2 -12L15 -16V-1L2 4Z" fill={side} />
    <Path d="M-17 -15L-6 -29L10 -25L2 -11Z" fill={roof} />
    <Path d="M10 -25L18 -15L2 -11Z" fill={roof} opacity={0.72} />
    <Path d="M-9 -11L-4 -9.6V-4L-9 -5.6Z" fill={lit ? '#ffc94d' : '#ffffff'} opacity={lit ? 1 : 0.55} />
  </G>
);

const Tree = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <G transform={[size, 0, 0, size, x, y]}>
    <Path d="M-2 0V-9H2V0Z" fill="#8a5b36" />
    <Circle cx={0} cy={-15} r={9} fill="#5f9f52" />
    <Circle cx={-3} cy={-18} r={4} fill="#7fbb68" />
  </G>
);
