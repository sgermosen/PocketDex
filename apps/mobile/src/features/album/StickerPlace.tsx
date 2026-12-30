import type { Species } from '@game/core';
import { memo, useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { colours, glide, Icon, Portrait, SHADOW, TOUCH, useTheme, Words } from '../../ui/index.ts';
import type { Look } from './book.ts';
import { wide } from './book.ts';

export interface StickerPlaceProps {
  species: Species;
  look: Look;
  /** What a screen reader says. */
  label: string;
  size: number;
  /** Width of its place in the row, for the name. */
  room: number;
  /** Size of the letters below it, the same for all in a row. */
  letters: number;
  /** Not stuck in yet: only its empty place is there. */
  waiting: boolean;
  /** Milliseconds until it presses itself in. null = not now. */
  press: number | null;
  onOpen: (id: string) => void;
}

/** Stuck in by hand: never quite straight, and always the same way. */
const tilt = (no: number): number => ((no * 37) % 9) - 4;

/** One place in the album. A friend is a sticker with its name, everybody else a pale shape with the number of the page. */
export const StickerPlace = memo(function StickerPlace({
  species,
  look,
  label,
  size,
  room,
  letters,
  waiting,
  press,
  onOpen,
}: StickerPlaceProps) {
  const { calm } = useTheme();
  const friend = look === 'friend';
  const there = useSharedValue(waiting ? 0 : 1);
  const scale = useSharedValue(1);
  const down = useSharedValue(0);
  const pressed = useRef(false);
  useEffect(() => {
    if (press === null || pressed.current) return;
    pressed.current = true;
    there.value = withDelay(press, withTiming(1, { duration: 70 }));
    if (calm) return;
    scale.value = 1.25;
    scale.value = withDelay(press + 40, glide(1, false, 'pop'));
  }, [press, calm, there, scale]);
  const own = useAnimatedStyle(() => ({
    opacity: there.value,
    transform: [{ scale: scale.value * (1 - 0.06 * down.value) }],
  }));
  const place = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.06 * down.value }] }));

  const inner = Math.round(size * 0.94);
  // "Espaguediente" on the smallest phone: a little narrower instead of three dots or letters that nobody can read
  const long = friend ? wide(species.name) * letters : 1;
  // and it grows only as long as it does not run into the next one
  const grows = Math.max(1, Math.min(NAME_GROWS, (room - APART) / long));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPressIn={() => {
        down.value = glide(1, calm, 'press');
      }}
      onPressOut={() => {
        down.value = glide(0, calm, 'pop');
      }}
      onPress={() => onOpen(species.id)}
      style={[styles.touch, { width: room }]}
      testID={`sticker-${species.id}`}
    >
      <View style={{ width: size, height: size }} aria-hidden>
        {friend && !waiting ? null : (
          <Animated.View style={[styles.empty, { width: size, height: size, borderRadius: size / 2 }, place]}>
            {friend ? null : (
              <Portrait species={species} size={inner} look={look === 'misted' ? 'misted' : 'shape'} bare />
            )}
          </Animated.View>
        )}
        {look === 'misted' ? (
          <View style={[styles.feeling, { borderRadius: size }]}>
            <Icon name={`mood-${species.mood}`} size={Math.max(24, Math.round(size * 0.34))} />
          </View>
        ) : null}
        {friend ? (
          <Animated.View style={[StyleSheet.absoluteFill, own]}>
            <View style={{ transform: [{ rotate: `${tilt(species.no)}deg` }] }}>
              <Portrait species={species} size={size} />
            </View>
          </Animated.View>
        ) : null}
      </View>
      <Words
        kind="number"
        align="center"
        lines={1}
        maxFontSizeMultiplier={grows}
        color={friend ? 'ink' : 'soft'}
        style={[
          styles.name,
          {
            fontSize: letters,
            width: Math.max(room, long) + OVERLAP,
            // otherwise a browser stops at the width of the place and puts three dots there
            maxWidth: Math.max(room, long) + OVERLAP,
            transform: [{ scaleX: Math.min(1, (room - APART) / long) }],
          },
        ]}
        aria-hidden
      >
        {friend ? species.name : species.no}
      </Words>
    </Pressable>
  );
});

/** So much stays free between two long names. */
const APART = 4;
/** The box of a name is wider than its letters, so that no phone puts three dots there. */
const OVERLAP = 12;

/** A line of its own below each sticker. Larger letters only grow a little: otherwise the leaf would have to scroll. */
export const NAME = { line: 20, gap: 2 } as const;
export const NAME_GROWS = 1.2;

const styles = StyleSheet.create({
  touch: { alignItems: 'center', minWidth: TOUCH, minHeight: TOUCH },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#b9c6de',
    backgroundColor: '#eef2f9',
  },
  feeling: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    padding: 2,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
  name: { lineHeight: NAME.line, marginTop: NAME.gap },
});

/** The longest name decides for all: four in a row on a small phone would run into each other in big letters. */
export const lettersFor = (names: readonly string[], room: number): number => {
  const longest = Math.max(1, ...names.map(wide));
  return Math.min(15, Math.max(11.6, (room - APART) / longest));
};
