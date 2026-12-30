import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { Sparkles } from '../../fx/index.ts';
import { useTheme } from '../../ui/index.ts';

const DUST = ['#ffe9b8', '#c9d4ff'] as const;

export interface AtticProps {
  /** The lantern burns. */
  lit: boolean;
  /** false = the globe was taken from the edge of the table, somebody looks into it. */
  globe?: boolean;
  /** Points from the top down to the foot of what stands in the middle, see Stands.tsx. null = nobody has measured it yet. */
  foot?: number | null;
}

/** Nana's attic at night, painted for phones that cannot show it in 3D. Everything stands where it stands there. */
export function Attic({ lit, globe = true, foot = null }: AtticProps) {
  const { calm } = useTheme();
  const { width, height } = useWindowDimensions();
  const warmth = useSharedValue(lit ? 1 : 0);
  useEffect(() => {
    warmth.value = withTiming(lit ? 1 : 0, { duration: 900 });
  }, [lit, warmth]);
  const warm = useAnimatedStyle(() => ({ opacity: warmth.value }));
  const unit = Math.min(width, height * 0.62);
  const table = height * TABLE;
  const higher = foot === null ? 0 : Math.max(0, table - (foot - unit * IN_FRONT));
  const rise = useSharedValue(higher);
  useEffect(() => {
    rise.value = withTiming(higher, { duration: calm ? 0 : RISE_MS });
  }, [higher, calm, rise]);
  const onTable = useAnimatedStyle(() => ({ transform: [{ translateY: -rise.value }] }));
  const pane = unit * 0.34;
  const window = { x: width / 2 + unit * 0.46 - pane, y: height * 0.09 };
  // from the upper left and the lower right edge of the glass down to the table
  const [a, b] = [
    { x: window.x + pane * 0.22, y: window.y + pane * 0.26 },
    { x: window.x + pane * 0.78, y: window.y + pane * 0.8 },
  ];
  const fall = (from: { x: number; y: number }): string =>
    `${from.x - (height * 0.62 - from.y) * 0.55} ${height * 0.62}`;
  const moonlight = `M${a.x} ${a.y}L${b.x} ${b.y}L${fall(b)}L${fall(a)}Z`;
  return (
    <View style={[StyleSheet.absoluteFill, styles.wall]} pointerEvents="none" aria-hidden>
      <Rafters width={width} height={table} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="moonlight" x1="0.8" y1="0" x2="0.25" y2="1">
            <Stop offset="0" stopColor="#a9bcff" stopOpacity={0.34} />
            <Stop offset="1" stopColor="#a9bcff" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d={moonlight} fill="url(#moonlight)" />
      </Svg>
      <View style={{ position: 'absolute', left: window.x, top: window.y }}>
        <Window size={pane} />
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, onTable]}>
        <View style={{ position: 'absolute', left: width / 2 - unit * 0.49, top: table - unit * 0.17 }}>
          <Books size={unit * 0.24} />
        </View>
        <View style={[styles.table, { top: table, height }]} testID="attic-table">
          <View style={styles.edge} />
          {[0.13, 0.28, 0.43, 0.58].map((at) => (
            <View key={at} style={[styles.seam, { top: `${at * 100}%` }]} />
          ))}
        </View>
        {globe ? (
          <View style={{ position: 'absolute', right: width / 2 - unit * 0.48, top: table - unit * 0.13 }}>
            <SnowGlobe size={unit * 0.23} />
          </View>
        ) : null}
        <Animated.View style={[StyleSheet.absoluteFill, styles.lamp, warm]} />
      </Animated.View>
      <Sparkles share={0.3} tints={DUST} />
    </View>
  );
}

/** Where the wood begins, as a share of the height: everything that stands on it stands below this line. */
const TABLE = 0.46;
/** What stands in the middle stands this far in front of the edge, as a share of the unit. Where it is higher up, the table comes along. */
const IN_FRONT = 0.12;
const RISE_MS = 420;

/** Beams of the roof run up to the ridge. */
const Rafters = ({ width, height }: { width: number; height: number }) => (
  <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none" style={StyleSheet.absoluteFill}>
    {[-46, -4, 38, 80, 122].map((x) => (
      <Path key={x} d={`M${x} 100L${50 + (x - 38) * 0.36} 0h5L${x + 11} 100Z`} fill="#12132f" opacity={0.55} />
    ))}
    <Rect x="0" y="33" width="100" height="3.2" fill="#12132f" opacity={0.6} />
  </Svg>
);

const Window = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Defs>
      <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#5f7be0" />
        <Stop offset="1" stopColor="#b9c8ff" />
      </LinearGradient>
      <ClipPath id="pane">
        <Circle cx="50" cy="50" r="38" />
      </ClipPath>
    </Defs>
    <Circle cx="50" cy="50" r="47" fill="#3a2436" />
    <Circle cx="50" cy="50" r="44" fill="#6d4540" />
    <G clipPath="url(#pane)">
      <Rect x="10" y="10" width="80" height="80" fill="url(#sky)" />
      <Circle cx="58" cy="42" r="17" fill="#fff8df" />
      <Circle cx="52" cy="37" r="3.4" fill="#efe3bd" />
      <Circle cx="63" cy="46" r="4.6" fill="#efe3bd" />
      <Circle cx="27" cy="30" r="1.8" fill="#ffffff" />
      <Circle cx="34" cy="62" r="1.4" fill="#ffffff" />
      <Circle cx="78" cy="70" r="1.7" fill="#ffffff" />
      <Path d="M10 84Q30 66 52 78T92 70V92H10Z" fill="#41549b" />
    </G>
    <Path d="M50 12V88M12 50H88" stroke="#6d4540" strokeWidth={5.5} />
    <Circle cx="50" cy="50" r="38" fill="none" stroke="#3a2436" strokeWidth={3} />
  </Svg>
);

const Books = ({ size }: { size: number }) => (
  <Svg width={size} height={size * 0.75} viewBox="0 0 100 75">
    <Path d="M6 58h84a5 5 0 0 1 0 15H6a7.500 7.5 0 0 1 0-15Z" fill="#2f5f78" />
    <Path d="M12 61.5h78v8H12Z" fill="#c9bfae" />
    <Path d="M14 42h74a7 7 0 0 1 0 16H14a5 5 0 0 1 0-16Z" fill="#8f3f4a" />
    <Path d="M12 46h74v8H12Z" fill="#c9bfae" />
    <Path d="M20 28h60a4 4 0 0 1 0 14H20a7 7 0 0 1 0-14Z" fill="#5a6e3c" />
    <Path d="M24 31.5h56v7H24Z" fill="#c9bfae" />
  </Svg>
);

const SnowGlobe = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="0 0 100 100">
    <Path d="M20 78h60l7 15q1 4-4 4H17q-5 0-4-4Z" fill="#7b4a35" />
    <Path d="M20 78h60l3 6H17Z" fill="#a4684a" />
    <Circle cx="50" cy="46" r="38" fill="#7f9be6" opacity={0.42} />
    <Path d="M15 60Q34 46 52 58T85 58A38 38 0 0 1 15 60Z" fill="#7fb488" opacity={0.9} />
    <Path d="M44 57V44l10-9 10 9v13Z" fill="#e9b467" />
    <Path d="M40 46l14-13 14 13Z" fill="#a34b45" />
    <Circle cx="50" cy="46" r="38" fill="none" stroke="#dfe8ff" strokeWidth={2.5} opacity={0.75} />
    <Path d="M24 32q6-12 17-15" stroke="#ffffff" strokeWidth={4.5} strokeLinecap="round" fill="none" opacity={0.8} />
  </Svg>
);

const styles = StyleSheet.create({
  wall: { overflow: 'hidden', backgroundImage: 'linear-gradient(180deg, #191a40 0%, #262556 30%, #3a2f63 46%)' },
  table: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundImage: 'linear-gradient(180deg, #5b3a45 0%, #4a2d3c 22%, #34203a 54%)',
  },
  edge: { height: 5, backgroundColor: 'rgba(190,170,220,0.28)' },
  seam: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: 'rgba(24,14,34,0.32)' },
  lamp: {
    backgroundImage:
      'radial-gradient(circle at 50% 44%, rgba(255,196,104,0.62) 0%, rgba(255,158,72,0.34) 26%, rgba(214,96,60,0.14) 52%, rgba(120,40,60,0) 78%)',
  },
});
