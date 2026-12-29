import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { mix, useTheme } from '../../ui/index.ts';
import { House, Tree } from './painted.tsx';

/** inside = in the globe, in its own evening light. day and night = in front of the door. */
export type Light = 'inside' | 'day' | 'night';

/** Drawn for a usual phone. Wider ones see more meadow, never less of the middle. */
const VIEW = { width: 390, height: 844 };

/** Hills, trees and a small house, for phones that cannot show them in 3D. In front of the door a path leads to them. */
export function Meadow({ light }: { light: Light }) {
  const { width, height } = useWindowDimensions();
  const { realm } = useTheme();
  const night = light === 'night';
  const outside = light !== 'inside';
  const sky: readonly [string, string] =
    light === 'inside' ? realm.sky : night ? ['#1d2150', '#5a5795'] : ['#79c4f2', '#e3f4f5'];
  const dim = (colour: string): string => (night ? mix(colour, '#232657', 0.56) : colour);
  const ground = outside ? '#9fce74' : realm.ground;
  const hill = (share: number): string => dim(mix(ground, outside ? '#4d9a63' : '#5f8f5a', share));
  const leaves = dim(outside ? '#4c9f5e' : '#4f8f63');
  const share = Math.max(width / VIEW.width, height / VIEW.height);
  /** What a wide screen cuts off at the top. Sun, moon and clouds stay in the picture. */
  const cut = (VIEW.height - height / share) / 2;
  return (
    <View style={[StyleSheet.absoluteFill, styles.all]} pointerEvents="none" aria-hidden>
      <Svg
        width={VIEW.width * share}
        height={VIEW.height * share}
        viewBox={`0 0 ${VIEW.width} ${VIEW.height}`}
        style={{
          position: 'absolute',
          left: (width - VIEW.width * share) / 2,
          top: (height - VIEW.height * share) / 2,
        }}
      >
        <Defs>
          <LinearGradient id="meadow-sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky[0]} />
            <Stop offset="1" stopColor={sky[1]} />
          </LinearGradient>
          <LinearGradient id="meadow-near" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={hill(0.62)} />
            <Stop offset="1" stopColor={hill(0.2)} />
          </LinearGradient>
          <RadialGradient id="meadow-light" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={night ? '#fff6d8' : '#fff3bf'} stopOpacity={0.85} />
            <Stop offset="1" stopColor={night ? '#fff6d8' : '#fff3bf'} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={VIEW.width} height="520" fill="url(#meadow-sky)" />
        <G transform={[1, 0, 0, 1, 0, cut * 0.9]}>
          {light === 'day' ? (
            <>
              <Circle cx="306" cy="112" r="92" fill="url(#meadow-light)" />
              <Circle cx="306" cy="112" r="34" fill="#ffe07a" />
              <Cloud x={66} y={130} size={1} />
              <Cloud x={214} y={196} size={0.66} />
            </>
          ) : (
            <Stars />
          )}
          {night ? <Moon x={306} y={112} /> : null}
        </G>
        <Path d="M-10 420Q70 322 176 388T400 330V560H-10Z" fill={hill(0.22)} />
        <Tree x={30} y={404} size={1.05} leaves={leaves} trunk={dim('#7a4a30')} />
        <Tree x={352} y={374} size={1.3} leaves={dim(outside ? '#5fb06a' : '#5b9a68')} trunk={dim('#7a4a30')} />
        <Path d="M-10 452Q120 372 236 414T400 402V620H-10Z" fill={hill(0.42)} />
        <House
          x={286}
          y={424}
          size={1}
          wall={dim('#f4cd92')}
          roof={dim(realm.accent)}
          door={dim('#8a4f35')}
          lamp={light === 'day' ? '#cfeaf5' : '#ffe28a'}
        />
        <Path d="M-10 480Q90 420 206 440T400 446V850H-10Z" fill="url(#meadow-near)" />
        {outside ? (
          <Path
            d="M96 850C150 690 336 640 262 548C230 508 250 466 266 432L282 432C276 470 278 508 312 548C394 646 304 700 318 850Z"
            fill={dim('#f3dfb4')}
            opacity={0.92}
          />
        ) : null}
        <Flowers night={night} />
      </Svg>
    </View>
  );
}

const Stars = () => (
  <G fill="#ffffff">
    {[
      [44, 60, 1.8],
      [98, 128, 1.4],
      [150, 52, 2.2],
      [206, 104, 1.5],
      [262, 40, 1.7],
      [346, 176, 1.5],
      [36, 210, 1.6],
      [128, 226, 1.3],
    ].map(([x, y, r]) => (
      <Circle key={x} cx={x} cy={y} r={r} opacity={0.85} />
    ))}
  </G>
);

const Moon = ({ x, y }: { x: number; y: number }) => (
  <G>
    <Circle cx={x} cy={y} r={92} fill="url(#meadow-light)" />
    <Circle cx={x} cy={y} r={34} fill="#fff6d8" />
    <Circle cx={x - 11} cy={y - 9} r={6} fill="#ece0b6" />
    <Circle cx={x + 10} cy={y + 8} r={8} fill="#ece0b6" />
  </G>
);

const Cloud = ({ x, y, size }: { x: number; y: number; size: number }) => (
  <G transform={[size, 0, 0, size, x, y]} fill="#ffffff" opacity={0.92}>
    <Ellipse cx={0} cy={8} rx={54} ry={14} />
    <Circle cx={-18} cy={-2} r={18} />
    <Circle cx={12} cy={-8} r={24} />
  </G>
);

const PETALS = ['#ffffff', '#ffd35c', '#f58fb0'] as const;
const Flowers = ({ night }: { night: boolean }) => (
  <G opacity={night ? 0.5 : 0.95}>
    {[
      [34, 520],
      [92, 486],
      [62, 610],
      [356, 520],
      [338, 604],
      [150, 556],
      [22, 700],
      [370, 716],
    ].map(([x = 0, y = 0], i) => (
      <G key={x}>
        {[0, 72, 144, 216, 288].map((turn) => (
          <Circle
            key={turn}
            cx={x + Math.cos((turn * Math.PI) / 180) * 4.4}
            cy={y + Math.sin((turn * Math.PI) / 180) * 4.4}
            r={3.4}
            fill={PETALS[i % PETALS.length]}
          />
        ))}
        <Circle cx={x} cy={y} r={2.8} fill={i % PETALS.length === 1 ? '#c9742b' : '#ffb02e'} />
      </G>
    ))}
  </G>
);

const styles = StyleSheet.create({ all: { overflow: 'hidden' } });
