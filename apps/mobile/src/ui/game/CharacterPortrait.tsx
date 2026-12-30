import type { StoryBeat } from '@game/core';
import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { usePicture } from '../bridge.ts';
import type { CastId } from '../icons/cast.ts';
import { CAST_COLOURS, castDrawing } from '../icons/cast.ts';
import type { Face } from '../icons/expression.ts';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { SHADOW } from '../theme/tokens.ts';
import type { PortraitSpecies } from './Portrait.tsx';
import { Drawn, Portrait } from './Portrait.tsx';

export const isCast = (speaker: string): speaker is CastId => Object.hasOwn(CAST_COLOURS, speaker);

/** Count Hurry and his Rushlings stand on the other side, so that a conversation has two sides. */
export const sideOf = (speaker: string): 'left' | 'right' =>
  speaker === 'hurry' || speaker === 'rushling' ? 'right' : 'left';

/** Of somebody who is still in the Mist: its own colour would give away who it is. */
export const MISTY = '#a3b8d8';

/** Their shoulders run out of the picture, also while they bob. */
const BUSTS: ReadonlySet<CastId> = new Set(['nana', 'hurry']);

export interface CharacterPortraitProps {
  /** One of the cast or a species id. */
  speaker: StoryBeat['speaker'];
  /** Needed when a Brumigo speaks. */
  species?: PortraitSpecies | undefined;
  face?: Face | undefined;
  /** A Brumigo that is still in the Mist: silver-blue, with its feeling. */
  misted?: boolean;
  /** Bobs while it talks. */
  speaking?: boolean;
  size?: number;
  label: string;
}

/** Round felt patch with somebody from the story. */
export function CharacterPortrait({
  speaker,
  species,
  face = 'happy',
  misted = false,
  speaking = false,
  size = 104,
  label,
}: CharacterPortraitProps) {
  const { calm } = useTheme();
  const bob = useSharedValue(0);
  useEffect(() => {
    if (!speaking || calm) {
      bob.value = withTiming(0, { duration: 160 });
      return;
    }
    bob.value = withRepeat(withSequence(withTiming(1, { duration: 150 }), withTiming(0, { duration: 170 })), -1);
    return () => {
      bob.value = withTiming(0, { duration: 160 });
    };
  }, [speaking, calm, bob]);
  const move = useAnimatedStyle(() => ({
    transform: [
      { translateY: -bob.value * 4 },
      { rotate: `${(bob.value - 0.5) * 3 * (speaking ? 1 : 0)}deg` },
      { scaleY: 1 + bob.value * 0.025 },
    ],
  }));

  const cast = isCast(speaker) ? speaker : null;
  const source = usePicture(cast ? `${cast}.${face}` : speaker);
  const drawing = useMemo(() => (cast ? castDrawing(cast, face) : null), [cast, face]);
  const bust = cast !== null && BUSTS.has(cast);
  const tint = cast ? CAST_COLOURS[cast] : misted ? MISTY : (species?.tint[0] ?? colours.wood);
  return (
    <View
      style={[
        styles.patch,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: mix(tint, colours.ink, 0.35),
          backgroundColor: mix(tint, colours.paperLight, 0.45),
        },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
    >
      <View style={[styles.seam, { borderRadius: size / 2 }]} />
      <Animated.View style={move}>
        {!cast && species ? (
          <Portrait species={species} look={misted ? 'misted' : 'friend'} size={size * 0.86} bare />
        ) : source ? (
          <Image source={source} style={{ width: size * 0.9, height: size * 0.9 }} contentFit="contain" />
        ) : drawing ? (
          <View style={bust && { top: size * 0.12 }}>
            <Drawn drawing={drawing} size={size * (bust ? 0.96 : 0.82)} />
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  patch: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 3, boxShadow: SHADOW.toy },
  seam: {
    ...StyleSheet.absoluteFill,
    margin: 4,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.75)',
  },
});
