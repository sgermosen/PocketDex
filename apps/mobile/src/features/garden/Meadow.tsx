import { daypart } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { services } from '../../services/index.ts';
import { mix } from '../../ui/index.ts';
import { onGrass } from './places.ts';

const NIGHT = '#26346f';
const BULBS = ['#e8604c', '#ffc64a', '#4fb3a5', '#7f8fe0', '#f08fb0'] as const;
const PETALS = ['#ffffff', '#ffd35c', '#f58fb0'] as const;
/** Between two pickets of the fence, and between two lamps. Points. */
const PICKET = 21;
const LAMP = 44;
/** Shares of the width and of the height. */
const FLOWERS = [
  [0.08, 0.66],
  [0.9, 0.63],
  [0.24, 0.73],
  [0.78, 0.74],
  [0.05, 0.79],
  [0.94, 0.82],
  [0.5, 0.69],
] as const;
const STARS = [
  [0.12, 0.2, 1.8],
  [0.3, 0.14, 1.4],
  [0.52, 0.19, 2.1],
  [0.7, 0.13, 1.5],
  [0.88, 0.22, 1.8],
  [0.2, 0.3, 1.4],
  [0.8, 0.33, 1.4],
] as const;

/** Grass, a fence and coloured lamps in front of the painted sky: the garden of phones that cannot show it in 3D. */
export function Meadow() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const part = daypart({ now: services.clock.now(), tz: services.clock.tz() });
  const night = part === 'night';
  const lit = night || part === 'dusk';
  const dim = (colour: string): string => (night ? mix(colour, NIGHT, 0.6) : colour);

  /** The meadow is a little round, as on a globe. */
  const crest = (x: number, base: number, rise: number): number => base + rise * ((2 * x) / width - 1) ** 2;
  const hill = (base: number, rise: number): string =>
    `M0 ${crest(0, base, rise)}Q${width / 2} ${base - rise} ${width} ${crest(width, base, rise)}V${height}H0Z`;
  const [far, near] = [height * 0.45, height * 0.53];
  const pickets = Array.from({ length: Math.ceil(width / PICKET) + 1 }, (_, i) => i * PICKET + 4);

  const [rope, sag] = [insets.top + 100, 34];
  const hangs = (x: number): number => rope + sag * (1 - ((2 * x) / width - 1) ** 2);
  /** On low phones the round buttons hang there. */
  const hangsLamps = onGrass(height);
  const many = Math.round(width / LAMP);
  const lamps = Array.from({ length: many }, (_, i) => ((i + 0.5) * width) / many);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" aria-hidden>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="garden-lamp" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#ffe9a8" stopOpacity={0.75} />
            <Stop offset="1" stopColor="#ffe9a8" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {night ? (
          <>
            <Rect width={width} height={height} fill="#1f2556" opacity={0.72} />
            {STARS.map(([x, y, r]) => (
              <Circle key={x} cx={x * width} cy={y * height} r={r} fill="#ffffff" opacity={0.85} />
            ))}
          </>
        ) : null}

        <Path d={hill(far, height * 0.05)} fill={dim('#c3d87c')} />
        {pickets.map((x) => {
          const foot = crest(x, near, height * 0.03) + 8;
          return (
            <Path
              key={x}
              d={`M${x} ${foot}V${foot - 34}L${x + 6} ${foot - 42}L${x + 12} ${foot - 34}V${foot}Z`}
              fill={dim('#fff6e6')}
              stroke={dim('#dcbfa2')}
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          );
        })}
        {[-26, -12].map((up) => (
          <Path
            key={up}
            d={`M0 ${crest(0, near, height * 0.03) + up + 8}Q${width / 2} ${near - height * 0.03 + up + 8} ${width} ${crest(width, near, height * 0.03) + up + 8}`}
            fill="none"
            stroke={dim('#f0d9bd')}
            strokeWidth={5}
          />
        ))}
        <Path d={hill(near, height * 0.03)} fill={dim('#a4cf5f')} />
        <Path d={hill(height * 0.72, height * 0.02)} fill={dim('#97c556')} />
        {FLOWERS.map(([x, y], i) => (
          <G key={x} opacity={night ? 0.6 : 1}>
            {[0, 72, 144, 216, 288].map((turn) => (
              <Circle
                key={turn}
                cx={x * width + Math.cos((turn * Math.PI) / 180) * 4.4}
                cy={y * height + Math.sin((turn * Math.PI) / 180) * 4.4}
                r={3.4}
                fill={dim(PETALS[i % PETALS.length]!)}
              />
            ))}
            <Circle cx={x * width} cy={y * height} r={2.8} fill={i % PETALS.length === 1 ? '#c9742b' : '#ffb02e'} />
          </G>
        ))}

        {hangsLamps ? (
          <>
            {' '}
            <Path
              d={`M0 ${rope}Q${width / 2} ${rope + 2 * sag} ${width} ${rope}`}
              fill="none"
              stroke={dim('#8a5a3c')}
              strokeWidth={2.5}
            />
            {lamps.map((x, i) => (
              <G key={x}>
                {lit ? <Circle cx={x} cy={hangs(x) + 11} r={26} fill="url(#garden-lamp)" /> : null}
                <Rect x={x - 3} y={hangs(x) - 1} width={6} height={6} rx={2} fill={dim('#8a5a3c')} />
                <Ellipse cx={x} cy={hangs(x) + 12} rx={6.5} ry={8.5} fill={BULBS[i % BULBS.length]} />
                <Ellipse cx={x - 2} cy={hangs(x) + 9} rx={1.6} ry={2.6} fill="#ffffff" opacity={0.75} />
              </G>
            ))}
          </>
        ) : null}
      </Svg>
    </View>
  );
}
