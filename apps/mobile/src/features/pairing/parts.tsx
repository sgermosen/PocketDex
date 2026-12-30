/** What both phones share: one frame, one kind of note, and the letters of a code. */
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav, useLeaveGuard } from '../../nav/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Card,
  colours,
  FirstMoments,
  glide,
  Icon,
  mix,
  Page,
  READING_WIDTH,
  SHADOW,
  SPACE,
  useCrowded,
  type useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { halves, LETTERS, spelt } from './pairing.ts';

/** Less than this: pictures get smaller, so that the words and the next step stand on the screen together. */
const LOW = 700;
/** More than this: a tablet, and nobody has to come close to it. */
const HIGH = 1_000;
export interface Room {
  width: number;
  height: number;
  /** What the bars at both ends of a phone leave of the height, measured in letters of the usual size: with larger ones it is less. */
  free: number;
  low: boolean;
  high: boolean;
  /** Large letters on a narrow phone: what stands side by side elsewhere stands below each other. */
  crowded: boolean;
}
export function useRoomFor(): Room {
  const { width, height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const high = height >= HIGH && width > READING_WIDTH;
  // with large letters every phone is a small one
  const letters = Math.min(1.5, Math.max(1, fontScale));
  return {
    width: Math.min(width, READING_WIDTH + 2 * SPACE.normal) - 2 * SPACE.normal,
    height,
    free: (height - top - bottom) / letters,
    low: !high && height < LOW * letters,
    high,
    crowded: useCrowded(),
  };
}

/** A tablet lies on the table: people sit further away from it than from the phone in their hand. */
export const FAR = { fontSize: 20, lineHeight: 29 } as const;
const FAR_TITLE = { fontSize: 32, lineHeight: 39 } as const;

export interface LeafProps {
  title: string;
  /** Goes to the page before, inside of this screen. null = "back" leaves the screen. 'none' = there is only the way on. */
  back: (() => void) | null | 'none';
  /** The picture on top, and below it the one thing that this page is about. */
  icon?: IconName | undefined;
  picture?: React.ReactNode;
  heading?: string | undefined;
  text?: string | undefined;
  footer?: React.ReactNode;
  /** Begins at the upper edge and not in the middle, because something on it grows while people look at it. */
  top?: boolean;
  /** For a page that shows one thing after the other: another word each time that other buttons come to lie at the same place. */
  state?: string;
  testID: string;
  children?: React.ReactNode;
}
/** One page: calm paper, a picture, one thing at a time. The way back of the phone and the button do the same. */
export function Leaf(leaf: LeafProps) {
  const { title, back, icon, picture, heading, text, footer, top = false, state, testID, children } = leaf;
  const { calm } = useTheme();
  const { low, high, crowded } = useRoomFor();
  // answers stand below the question, and there the words need the room more than the picture
  const drawn = icon && !(low && crowded && children) ? icon : null;
  const there = useSharedValue(0);
  useEffect(() => {
    there.value = glide(1, calm, 'settle');
  }, [there, calm]);
  // not `entering`: in a browser that holds on to the width of the first moment, also when the window changes
  const comes = useAnimatedStyle(() => ({
    opacity: Math.min(1, there.value),
    transform: [{ translateY: calm ? 0 : (1 - there.value) * 18 }],
  }));
  useLeaveGuard(
    back &&
      (() => {
        if (back !== 'none') back();
        return false;
      }),
  );
  return (
    <>
      <Page
        title={title}
        ground="paper"
        onBack={back === 'none' ? undefined : nav.back}
        footer={footer}
        testID={testID}
      >
        <Animated.View style={[styles.leaf, low && styles.tight, !top && styles.middle, comes]}>
          {picture ?? (drawn ? <Patch icon={drawn} size={low ? 76 : high ? 168 : 124} /> : null)}
          {heading || text ? (
            <View style={styles.words}>
              {heading ? (
                <Words kind="title" align="center" style={[styles.text, high && FAR_TITLE]}>
                  {heading}
                </Words>
              ) : null}
              {text ? (
                <Words
                  kind={heading ? 'body' : 'strong'}
                  align="center"
                  color={heading ? 'soft' : 'ink'}
                  style={[styles.text, high && FAR]}
                >
                  {text}
                </Words>
              ) : null}
            </View>
          ) : null}
          {children}
        </Animated.View>
      </Page>
      {/* the pages of a screen take each other's place: where "A child" was lies an age now, and nobody would see that it was chosen */}
      <FirstMoments key={state} />
    </>
  );
}

/** For `back` while an answer is on its way: whoever goes now would never hear it. */
export const wait = (): void => undefined;

/** Something drawn on a round piece of felt, as in a question. */
function Patch({ icon, size }: { icon: IconName; size: number }) {
  const { accent } = useTheme();
  return (
    <View
      style={[
        styles.patch,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: mix(accent.face, colours.paperLight, 0.8),
          borderColor: mix(accent.face, colours.paper, 0.4),
        },
      ]}
    >
      <Icon name={icon} size={Math.round(size * 0.64)} />
    </View>
  );
}

/** One calm sentence with its picture. `important`: a screen reader says it by itself. */
export function Note({ icon, text, important = false }: { icon: IconName; text: string; important?: boolean }) {
  const { high, crowded } = useRoomFor();
  return (
    <Card style={crowded ? styles.stacked : styles.note}>
      <Icon name={icon} size={30} color={colours.navy} />
      <Words
        align={crowded ? 'center' : 'left'}
        style={[!crowded && styles.grow, high && FAR]}
        {...(important ? { accessibilityLiveRegion: 'polite' as const } : {})}
      >
        {text}
      </Words>
    </Card>
  );
}

/** Space between two letters, and between the two halves of a code. */
const GAP = 6;
const MIDDLE = 18;
const WIDEST = 48;
/** All eight stand on one line, also on the smallest phone. */
export function useTile(): { width: number; height: number } {
  const { width, high } = useRoomFor();
  const fits = Math.floor((width - MIDDLE - (LETTERS - 2) * GAP) / LETTERS);
  const tile = Math.min(high ? WIDEST * 1.25 : WIDEST, fits);
  return { width: tile, height: Math.round(tile * 1.28) };
}
/** The letters of a code like wooden tiles, so that two people can compare them one by one. */
export function Letters({ code }: { code: string }) {
  const tile = useTile();
  const size = { ...tile, borderRadius: Math.round(tile.width * 0.24) };
  const letters = { fontSize: Math.round(tile.width * 0.7), lineHeight: Math.round(tile.width * 0.95) };
  return (
    <View
      style={styles.halves}
      accessible
      // a browser knows no role "text", and would read eight headings of one letter each
      accessibilityRole="image"
      accessibilityLabel={spelt(code)}
      testID="pairing-letters"
    >
      {halves(code).map((half, i) => (
        <View key={i} style={styles.half}>
          {[...half].map((letter, k) => (
            <View key={k} style={[styles.tile, size]}>
              <Words kind="title" maxFontSizeMultiplier={1} style={letters}>
                {letter}
              </Words>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Where the code is, in the words of the doors that lead there. */
export const wayToPhones = (t: ReturnType<typeof useText>): { family: string; grownUps: string; phones: string } => ({
  family: t('shell.tabs.family'),
  grownUps: t('parents.title'),
  phones: t('parents.door.phones.title'),
});

const styles = StyleSheet.create({
  leaf: { alignItems: 'stretch', gap: SPACE.normal, flexGrow: 1 },
  middle: { justifyContent: 'center' },
  tight: { gap: SPACE.medium },
  words: { gap: SPACE.small, alignItems: 'center' },
  // without it a long address reaches over both edges of the screen
  text: { maxWidth: '100%' },
  patch: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed' },
  note: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  stacked: { alignItems: 'center', gap: SPACE.small },
  grow: { flex: 1, minWidth: 0 },
  halves: { flexDirection: 'row', justifyContent: 'center', gap: MIDDLE },
  half: { flexDirection: 'row', gap: GAP },
  tile: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.low,
  },
});
