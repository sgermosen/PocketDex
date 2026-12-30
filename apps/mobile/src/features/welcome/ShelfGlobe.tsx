import type { AvatarLook } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { colours, Drawn, keeperDrawing, mix, useTheme } from '../../ui/index.ts';
import { House, Tree } from './painted.tsx';

/** In a drawing of 200 x 200. */
const GLASS = { x: 100, y: 92, r: 82 } as const;

/** The first globe on Nana's table, for phones that cannot show it in 3D. The keeper stands in it already. */
export function ShelfGlobe({ size, look }: { size: number; look: AvatarLook }) {
  const { realm, calm } = useTheme();
  const drift = useSharedValue(0);
  useEffect(() => {
    if (calm) return;
    const breath = { duration: 3_800, easing: Easing.inOut(Easing.sin) };
    drift.value = withRepeat(withSequence(withTiming(1, breath), withTiming(-1, breath)), -1, true);
    return () => {
      drift.value = 0;
    };
  }, [calm, drift]);
  const near = useAnimatedStyle(() => ({ transform: [{ translateX: drift.value * size * 0.05 }] }));
  const far = useAnimatedStyle(() => ({ transform: [{ translateX: drift.value * size * -0.035 }] }));
  const keeper = Math.round(size * 0.2);
  const inside = size * ((GLASS.r * 2) / 200);
  const edge = { x: size * ((GLASS.x - GLASS.r) / 200), y: size * ((GLASS.y - GLASS.r) / 200) };
  const hill = (share: number): string => mix(realm.ground, '#5f8f5a', share);
  return (
    <View style={{ width: size, height: size }} testID="shelf-globe">
      <Svg width={size} height={size} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="shelf-sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={realm.sky[0]} />
            <Stop offset="0.75" stopColor={realm.sky[1]} />
          </LinearGradient>
          <LinearGradient id="shelf-wood" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#b8703f" />
            <Stop offset="1" stopColor="#7a4327" />
          </LinearGradient>
          <ClipPath id="shelf-glass">
            <Circle cx={GLASS.x} cy={GLASS.y} r={GLASS.r} />
          </ClipPath>
        </Defs>
        <Ellipse cx="100" cy="190" rx="86" ry="9" fill="#1d1024" opacity={0.4} />
        <G clipPath="url(#shelf-glass)">
          <Rect x="10" y="6" width="180" height="176" fill="url(#shelf-sky)" />
          <Circle cx="58" cy="52" r="1.6" fill="#ffffff" />
          <Circle cx="92" cy="30" r="2" fill="#ffffff" />
          <Circle cx="142" cy="46" r="1.6" fill="#ffffff" />
          <Path d="M10 120Q48 78 92 108T190 96V190H10Z" fill={hill(0.35)} />
          <Tree x={46} y={118} size={0.52} leaves="#4f8f63" trunk="#7a4a30" />
          <Tree x={164} y={112} size={0.62} leaves="#5b9a68" trunk="#7a4a30" />
          <Path d="M10 140Q70 112 118 130T190 126V190H10Z" fill={hill(0.6)} />
          <House x={138} y={132} size={0.56} wall="#f4cd92" roof={realm.accent} door="#8a4f35" lamp="#ffe28a" />
        </G>
      </Svg>
      {/* whatever drifts stays behind the glass */}
      <View
        style={[styles.glass, { left: edge.x, top: edge.y, width: inside, height: inside, borderRadius: inside / 2 }]}
      >
        <View style={{ width: size, height: size, left: -edge.x, top: -edge.y }}>
          <Animated.View style={[StyleSheet.absoluteFill, far]}>
            <Mist size={size} y={128} />
          </Animated.View>
          <View style={{ position: 'absolute', left: size * 0.36 - keeper / 2, top: size * 0.725 - keeper }}>
            <Drawn drawing={keeperDrawing(look)} size={keeper} />
          </View>
          <Animated.View style={[StyleSheet.absoluteFill, near]}>
            <Mist size={size} y={149} />
          </Animated.View>
        </View>
      </View>
      <Svg width={size} height={size} viewBox="0 0 200 200" style={StyleSheet.absoluteFill}>
        <Circle cx={GLASS.x} cy={GLASS.y} r={GLASS.r} fill="#cfe0ff" opacity={0.12} />
        <Circle cx={GLASS.x} cy={GLASS.y} r={GLASS.r} fill="none" stroke="#e8f0ff" strokeWidth={3.5} opacity={0.85} />
        <Path
          d="M40 62Q52 32 80 22"
          stroke="#ffffff"
          strokeWidth={8}
          strokeLinecap="round"
          fill="none"
          opacity={0.75}
        />
        <Circle cx="35" cy="78" r="4.2" fill="#ffffff" opacity={0.75} />
        <Path d="M37 158Q100 176 163 158L176 186Q178 193 170 193H30Q22 193 24 186Z" fill="url(#shelf-wood)" />
        <Path d="M35 156Q100 176 165 156V163Q100 183 35 163Z" fill={colours.honey} />
        <Path d="M35 156Q100 176 165 156" stroke="#fff0b5" strokeWidth={2} fill="none" opacity={0.8} />
        <Path d="M88 183h24v5H88Z" fill={colours.honey} opacity={0.9} />
      </Svg>
    </View>
  );
}

/** It lies low in the globe. */
const Mist = ({ size, y }: { size: number; y: number }) => (
  <Svg width={size} height={size} viewBox="0 0 200 200">
    <G opacity={0.62}>
      <Ellipse cx="66" cy={y} rx="34" ry="9" fill="#eef4ff" />
      <Ellipse cx="112" cy={y + 6} rx="38" ry="10" fill="#eef4ff" />
      <Ellipse cx="90" cy={y - 6} rx="22" ry="8" fill="#ffffff" />
      <Ellipse cx="136" cy={y - 2} rx="20" ry="8" fill="#ffffff" />
    </G>
  </Svg>
);

const styles = StyleSheet.create({ glass: { position: 'absolute', overflow: 'hidden' } });
