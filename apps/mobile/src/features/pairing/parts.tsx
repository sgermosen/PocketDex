/** What both phones share: one frame, one kind of note, and the letters of a code. */
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav, useLeaveGuard } from '../../nav/index.ts';
import type { IconName, LeafProps as PaperProps } from '../../ui/index.ts';
import {
  Card,
  colours,
  FirstMoments,
  Icon,
  Leaf as PaperLeaf,
  READING_WIDTH,
  SHADOW,
  SPACE,
  useCrowded,
  type useText,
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

export interface LeafProps extends Omit<PaperProps, 'onBack' | 'above' | 'middle' | 'testID'> {
  /** Goes to the page before, inside of this screen. null = "back" leaves the screen. 'none' = there is only the way on. */
  back: (() => void) | null | 'none';
  /** Begins at the upper edge and not in the middle, because something on it grows while people look at it. */
  top?: boolean;
  /** For a page that shows one thing after the other: another word each time that other buttons come to lie at the same place. */
  state?: string;
  testID: string;
}
/** One page of the two phones. The way back of the phone and the button do the same. */
export function Leaf({ back, icon, top = false, state, children, ...leaf }: LeafProps) {
  const { low, crowded } = useRoomFor();
  useLeaveGuard(
    back &&
      (() => {
        if (back !== 'none') back();
        return false;
      }),
  );
  return (
    <>
      <PaperLeaf
        {...leaf}
        // answers stand below the question, and there the words need the room more than the picture
        icon={low && crowded && children ? undefined : icon}
        middle={!top}
        onBack={back === 'none' ? undefined : nav.back}
      >
        {children}
      </PaperLeaf>
      {/* the pages of a screen take each other's place: where "A child" was lies an age now, and nobody would see that it was chosen */}
      <FirstMoments key={state} />
    </>
  );
}

/** For `back` while an answer is on its way: whoever goes now would never hear it. */
export const wait = (): void => undefined;

/** One calm sentence with its picture. `important`: a screen reader says it by itself. */
export function Note({ icon, text, important = false }: { icon: IconName; text: string; important?: boolean }) {
  const { crowded } = useRoomFor();
  return (
    <Card style={crowded ? styles.stacked : styles.note}>
      <Icon name={icon} size={30} color={colours.navy} />
      <Words
        align={crowded ? 'center' : 'left'}
        style={[!crowded && styles.grow]}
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
