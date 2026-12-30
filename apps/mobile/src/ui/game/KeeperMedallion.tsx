import type { AvatarLook } from '@game/core';
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { keeperDrawing } from '../icons/keeper.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW } from '../theme/tokens.ts';
import { Drawn } from './Portrait.tsx';

const Ring = Animated.createAnimatedComponent(Circle);
const R = 45;
const AROUND = 2 * Math.PI * R;

export interface KeeperMedallionProps {
  avatar: AvatarLook;
  level?: number;
  /** Way to the next level, 0-1. */
  share?: number;
  size?: number;
  /** For the ear. Empty = the words beside it say who that is, and a screen reader passes over it. */
  label: string;
}

/** Head of a keeper on enamel, with the way to the next level as a honey-coloured ring. */
export const KeeperMedallion = memo(function KeeperMedallion({
  avatar,
  level,
  share = 0,
  size = 72,
  label,
}: KeeperMedallionProps) {
  const { calm } = useTheme();
  const drawing = useMemo(() => keeperDrawing(avatar), [avatar]);
  const way = useSharedValue(share);
  useEffect(() => {
    // a new level starts a new ring instead of running backwards
    if (share < way.value - 0.02) way.value = 0;
    way.value = glide(share, calm, 'settle');
  }, [share, calm, way]);
  const ring = useAnimatedProps(() => ({ strokeDashoffset: AROUND * (1 - Math.min(1, Math.max(0, way.value))) }));
  const inner = size * 0.78;
  return (
    <View
      style={{ width: size, height: size }}
      {...(label
        ? { accessible: true, accessibilityRole: 'image' as const, accessibilityLabel: label }
        : { 'aria-hidden': true })}
    >
      <View style={[styles.plate, { width: size, height: size, borderRadius: size / 2 }]}>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={styles.ring} aria-hidden>
          <Circle cx={50} cy={50} r={R} fill="none" stroke={colours.paperEdge} strokeWidth={8} />
          <Ring
            cx={50}
            cy={50}
            r={R}
            fill="none"
            stroke={colours.honeyDeep}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={[AROUND, AROUND]}
            animatedProps={ring}
            transform="rotate(-90 50 50)"
          />
          <Circle cx={50} cy={50} r={R + 1.6} fill="none" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1.8} />
        </Svg>
        <View
          style={[
            styles.head,
            {
              width: inner,
              height: inner,
              borderRadius: inner / 2,
              backgroundColor: mix(avatar.color, colours.paperLight, 0.6),
            },
          ]}
        >
          <Drawn drawing={drawing} size={inner * 0.98} />
        </View>
      </View>
      {level === undefined ? null : (
        <View style={styles.level}>
          {/* its line has to fit into the badge: Android makes the letters of one line smaller until it does, down to a dot */}
          <Words kind="label" lines={1} maxFontSizeMultiplier={1.2} color={colours.ink} style={styles.number}>
            {level}
          </Words>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  plate: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  ring: { position: 'absolute' },
  head: { overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  level: {
    position: 'absolute',
    bottom: -5,
    right: -5,
    minWidth: 28,
    height: 28,
    paddingHorizontal: 5,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.honey,
    borderWidth: 2.5,
    borderColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  number: { lineHeight: 19 },
});
