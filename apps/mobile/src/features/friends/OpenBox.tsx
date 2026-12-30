import type { AvatarLook, EmoteId } from '@game/core';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay } from 'react-native-reanimated';
import type { IconName } from '../../ui/index.ts';
import { colours, Drawn, glide, Icon, KeeperMedallion, SHADOW, useTheme } from '../../ui/index.ts';
import { parcelArt } from './parcel-art.ts';

export interface OpenBoxProps {
  /** The favourite colour of whoever gives. The other one gets the parcel in the same paper. */
  colour: string;
  to: AvatarLook | null;
  emote: EmoteId | null;
  treat: IconName | null;
  /** The lid is on and the bow is tied. */
  closed: boolean;
  size: number;
}

/** What was packed so far. It fills up from page to page, so nobody has to remember anything. */
export function OpenBox({ colour, to, emote, treat, closed, size }: OpenBoxProps) {
  const { calm } = useTheme();
  const art = useMemo(() => parcelArt(colour), [colour]);
  const shut = useSharedValue(closed ? 1 : 0);
  const tied = useSharedValue(closed ? 1 : 0);
  useEffect(() => {
    shut.value = glide(closed ? 1 : 0, calm, 'settle');
    tied.value = closed ? withDelay(calm ? 0 : 160, glide(1, calm, 'pop')) : glide(0, calm, 'settle');
  }, [closed, calm, shut, tied]);

  const things = useAnimatedStyle(() => ({
    transform: [{ translateY: size * 0.34 * shut.value }, { scale: 1 - 0.3 * shut.value }],
  }));
  const lid = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, shut.value * 1.6)),
    transform: [{ translateY: -size * 0.5 * (1 - shut.value) }, { rotate: `${-14 * (1 - shut.value)}deg` }],
  }));
  const bow = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, tied.value * 1.6)),
    transform: [{ translateY: -size * 0.3 * (1 - tied.value) }, { scale: 0.6 + 0.4 * tied.value }],
  }));

  const layer = [StyleSheet.absoluteFill, { top: size * AIR }];
  const face = Math.round(size * 0.4);
  return (
    <View style={{ width: size, height: size * (1 + AIR), alignSelf: 'center' }} aria-hidden testID="box">
      <View style={[styles.shade, { left: size * 0.08, right: size * 0.08, height: size * 0.11 }]} />
      <View style={layer}>
        <Drawn drawing={art.inside} size={size} />
      </View>
      <Animated.View style={[StyleSheet.absoluteFill, things]}>
        {treat ? (
          <Popped key={treat} style={{ left: size * 0.54, top: size * 0.3 }} turn={12}>
            <Icon name={treat} size={Math.round(size * 0.38)} />
          </Popped>
        ) : null}
        {emote ? (
          <Popped key={emote} style={{ left: size * 0.12, top: size * 0.05 }} turn={-6}>
            <Icon name={`emote-${emote}`} size={Math.round(size * 0.54)} />
          </Popped>
        ) : null}
      </Animated.View>
      <View style={layer}>
        <View style={StyleSheet.absoluteFill}>
          <Drawn drawing={art.left} size={size} />
        </View>
        <View style={StyleSheet.absoluteFill}>
          <Drawn drawing={art.right} size={size} />
        </View>
      </View>
      <Animated.View style={[layer, lid]}>
        <Drawn drawing={art.lid} size={size} />
      </Animated.View>
      <Animated.View style={[layer, bow]}>
        <Drawn drawing={art.bow} size={size} />
      </Animated.View>
      <View
        style={[
          styles.label,
          { left: -face * 0.42, bottom: size * 0.05, width: face + 10, height: face + 10, borderRadius: face },
          !to && styles.nobody,
        ]}
      >
        {to ? (
          <Popped key={JSON.stringify(to)} style={styles.face}>
            <KeeperMedallion avatar={to} size={face} label="" />
          </Popped>
        ) : null}
      </View>
    </View>
  );
}

/** Points above the box, as a share of its size: what lies in it looks out. */
const AIR = 0.12;

/** Comes in with a hop, so that the eye sees where a touch has gone. */
function Popped({ style, turn = 0, children }: { style: object; turn?: number; children: React.ReactNode }) {
  const { calm } = useTheme();
  const up = useSharedValue(calm ? 1 : 0.4);
  useEffect(() => {
    up.value = glide(1, calm, 'pop');
  }, [calm, up]);
  const move = useAnimatedStyle(() => ({ transform: [{ scale: up.value }, { rotate: `${turn}deg` }] }));
  return <Animated.View style={[styles.popped, style, move]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  shade: {
    position: 'absolute',
    bottom: 0,
    borderRadius: 999,
    backgroundImage: 'radial-gradient(ellipse, rgba(74,42,18,0.3) 0%, rgba(74,42,18,0) 70%)',
  },
  popped: { position: 'absolute' },
  label: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.toy,
    transform: [{ rotate: '-6deg' }],
  },
  // nobody is chosen yet: an empty tag
  nobody: { borderStyle: 'dashed', borderColor: colours.stitch, boxShadow: 'none' },
  face: { position: 'relative' },
});
