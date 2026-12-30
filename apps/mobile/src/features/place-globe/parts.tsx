/** What the pages around the map share: one frame, and the size of the window they have. */
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav } from '../../nav/index.ts';
import type { LeafProps } from '../../ui/index.ts';
import { colours, Leaf as PaperLeaf, READING_WIDTH, SPACE, Words } from '../../ui/index.ts';

/** Less than this: pictures get smaller, so that the words and the next step stand on the screen together. */
const LOW = 700;
/** More than this: a tablet, and nobody has to come close to it. */
const HIGH = 1_000;
/** From here on somebody has asked for large letters, and a sentence takes twice as many lines. */
const LARGE = 1.25;
export function useRoomFor() {
  const { width, height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return {
    width: Math.min(width, READING_WIDTH + 2 * SPACE.normal) - 2 * SPACE.normal,
    /** Without the clock at the top and the line at the bottom. */
    height: height - top - bottom,
    low: height < LOW,
    high: height >= HIGH && width > READING_WIDTH,
    largeLetters: fontScale > LARGE,
    /** How much larger the letters are than they are drawn. */
    letters: fontScale,
  };
}

/** One page around the map. The way back is the one of the phone: PlaceGlobeScreen knows where it leads. */
export function Leaf(leaf: Omit<LeafProps, 'onBack' | 'above' | 'style'>) {
  const { low, high } = useRoomFor();
  return <PaperLeaf {...leaf} onBack={nav.back} style={!low && !high && styles.air} />;
}

const TAG = { letters: 12, line: 16, edge: 2 } as const;
export const heightOfTag = (size: number, lines: number): number => TAG.line * size * lines + 2 * TAG.edge;
/** Where the globe ends earlier for somebody. The frame has the colour of that line on the map. */
export function OwnTag({ children, size, maxWidth }: { children: string; size: number; maxWidth?: number }) {
  return (
    <Words
      kind="label"
      align="center"
      style={[styles.tag, { fontSize: TAG.letters * size, lineHeight: TAG.line * size, maxWidth }]}
      testID="place-own"
    >
      {children}
    </Words>
  );
}

const styles = StyleSheet.create({
  air: { paddingTop: SPACE.small },
  tag: {
    alignSelf: 'center',
    paddingHorizontal: 7,
    borderWidth: TAG.edge,
    borderColor: colours.honeyDeep,
    borderRadius: 9,
    backgroundColor: colours.paperLight,
    overflow: 'hidden',
  },
});
