/** What the pages around the map share: one frame, and the size of the window they have. */
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nav } from '../../nav/index.ts';
import type { IconName } from '../../ui/index.ts';
import { colours, glide, Icon, mix, Page, READING_WIDTH, SPACE, useTheme, Words } from '../../ui/index.ts';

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

export interface LeafProps {
  title: string;
  /** The picture on top, and below it the one thing that this page is about. */
  icon?: IconName;
  picture?: React.ReactNode;
  heading?: string;
  text?: string;
  footer?: React.ReactNode;
  /** Little to read: it stands in the middle of the page and not at its upper edge. */
  middle?: boolean;
  testID: string;
  children?: React.ReactNode;
}
/** One page: calm paper, a picture, one thing at a time. The way back is the one of the phone: PlaceGlobeScreen knows where it leads. */
export function Leaf({ title, icon, picture, heading, text, footer, middle = false, testID, children }: LeafProps) {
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
  return (
    <Page title={title} ground="paper" onBack={nav.back} footer={footer} testID={testID}>
      <Animated.View style={[styles.leaf, low && styles.tight, middle && styles.middle, comes]}>
        {picture ?? (icon ? <Patch icon={icon} size={low ? 76 : high ? 200 : 124} /> : null)}
        {heading ? (
          <View style={styles.words}>
            <Words kind="title" align="center">
              {heading}
            </Words>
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

/** Something drawn on a round piece of felt, as in a question. */
export function Patch({ icon, size }: { icon: IconName; size: number }) {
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
  leaf: { gap: SPACE.normal, paddingTop: SPACE.small },
  tight: { gap: SPACE.medium, paddingTop: 0 },
  middle: { flexGrow: 1, justifyContent: 'center' },
  words: { gap: SPACE.small },
  text: { alignSelf: 'center', maxWidth: 440 },
  patch: { alignSelf: 'center', borderWidth: 3, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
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
