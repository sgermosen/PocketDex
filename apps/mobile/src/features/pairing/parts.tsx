/** What both phones share: one frame, one kind of note, the letters of a code and a card with somebody on it. */
import type { AvatarLook } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { nav, useLeaveGuard } from '../../nav/index.ts';
import type { IconName } from '../../ui/index.ts';
import {
  Card,
  colours,
  Drawn,
  glide,
  Icon,
  keeperDrawing,
  mix,
  Page,
  READING_WIDTH,
  SHADOW,
  SPACE,
  type useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { halves, spelt } from './pairing.ts';

/** Less than this: pictures get smaller, so that the words and the next step stand on the screen together. */
const LOW = 700;
/** More than this: a tablet, and nobody has to come close to it. */
const HIGH = 1_000;
export function useRoomFor(): { width: number; height: number; low: boolean; high: boolean } {
  const { width, height } = useWindowDimensions();
  return {
    width: Math.min(width, READING_WIDTH + 2 * SPACE.normal) - 2 * SPACE.normal,
    height,
    low: height < LOW,
    high: height >= HIGH && width > READING_WIDTH,
  };
}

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
  testID: string;
  children?: React.ReactNode;
}
/** One page: calm paper, a picture, one thing at a time. The way back of the phone and the button do the same. */
export function Leaf({ title, back, icon, picture, heading, text, footer, top = false, testID, children }: LeafProps) {
  const { calm } = useTheme();
  const { low, high } = useRoomFor();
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
    <Page title={title} ground="paper" onBack={back === 'none' ? undefined : nav.back} footer={footer} testID={testID}>
      <Animated.View style={[styles.leaf, low && styles.tight, !top && styles.middle, comes]}>
        {picture ?? (icon ? <Patch icon={icon} size={low ? 76 : high ? 168 : 124} /> : null)}
        {heading || text ? (
          <View style={styles.words}>
            {heading ? (
              <Words kind="title" align="center">
                {heading}
              </Words>
            ) : null}
            {text ? (
              <Words align="center" color="soft" style={styles.text}>
                {text}
              </Words>
            ) : null}
          </View>
        ) : null}
        {children}
      </Animated.View>
    </Page>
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
  return (
    <Card style={styles.note}>
      <Icon name={icon} size={30} color={colours.navy} />
      <Words style={styles.grow} {...(important ? { accessibilityLiveRegion: 'polite' as const } : {})}>
        {text}
      </Words>
    </Card>
  );
}

/** Space between two letters, and between the two halves of a code. */
const GAP = 6;
const MIDDLE = 18;
const WIDEST = 48;
const LETTERS = 8;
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
      accessibilityRole="text"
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

export interface FigureCardProps {
  looks: readonly AvatarLook[];
  colour: string;
  title: string;
  text: string;
  selected?: boolean;
  onPress(): void;
  testID: string;
}
/** An answer with somebody on it, so that nobody has to read before they know which one is theirs. */
export function FigureCard({ looks, colour, title, text, selected = false, onPress, testID }: FigureCardProps) {
  const { low, high } = useRoomFor();
  const size = low ? 72 : high ? 128 : 96;
  return (
    <Card
      look="felt"
      colour={colour}
      label={`${title}. ${text}`}
      selected={selected}
      onPress={onPress}
      style={styles.figure}
      testID={testID}
    >
      <View style={[styles.stands, { width: size * (looks.length > 1 ? 1.3 : 1), height: size }]}>
        {looks.map((look, i) => (
          <View key={i} style={[styles.one, i > 0 ? styles.right : looks.length > 1 && styles.left]}>
            <Drawn drawing={keeperDrawing(look)} size={size * (look.body === 'small' ? 0.74 : 1)} />
          </View>
        ))}
      </View>
      <View style={styles.saying}>
        <Words kind="button">{title}</Words>
        <Words>{text}</Words>
      </View>
      <Icon name="sign-next" size={24} color={colours.inkSoft} />
    </Card>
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
  text: { maxWidth: 440 },
  patch: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed' },
  note: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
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
  figure: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium, paddingVertical: SPACE.medium },
  stands: { flexDirection: 'row', justifyContent: 'center' },
  one: { position: 'absolute', bottom: 0 },
  left: { left: 0 },
  right: { right: 0 },
  saying: { flex: 1, minWidth: 0, gap: SPACE.hair },
});
