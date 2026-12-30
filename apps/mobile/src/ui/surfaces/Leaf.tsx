import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours } from '../theme/colours.ts';
import { useBigScreen } from '../theme/far.ts';
import { glide } from '../theme/motion.ts';
import { useTheme } from '../theme/theme.tsx';
import { SPACE } from '../theme/tokens.ts';
import { Page } from './Page.tsx';

/** Less than this: the picture gets smaller, so that the words and the next step stand on the screen together. */
const LOW = 700;
/** From here on there is so much room that a page with little on it looks empty, and its picture lost. */
const HIGH = 1_000;
const PATCH = { low: 76, usual: 124, high: 184 } as const;
/** So far down does a page begin on a tablet. A part of the height and not its middle: that would jump whenever the keyboard comes. */
const DOWN = 0.07;

export interface LeafProps {
  title: string;
  onBack?: (() => void) | undefined;
  /** Something small above the picture: page so many of so many. */
  above?: React.ReactNode;
  /** The picture on top, and below it the one thing that this page is about. */
  icon?: IconName | undefined;
  picture?: React.ReactNode;
  heading?: string | undefined;
  text?: string | undefined;
  footer?: React.ReactNode;
  /** Little to read: it stands in the middle of the page and not at its upper edge. */
  middle?: boolean;
  /** On the paper around everything that lies on it. */
  style?: StyleProp<ViewStyle>;
  testID?: string | undefined;
  children?: React.ReactNode;
}

/**
 * A page about one thing: calm paper, a picture, a heading, and below it whatever the screen puts there. It knows by itself how large its
 * picture is on a small phone and on a tablet. What the way back does is for the screen to say.
 */
export function Leaf(leaf: LeafProps) {
  const { title, onBack, above, icon, picture, heading, text, footer, middle = false, style, testID, children } = leaf;
  const { calm } = useTheme();
  const { height, fontScale } = useWindowDimensions();
  const high = useBigScreen() && height >= HIGH;
  // with large letters every phone is a small one
  const low = !high && height < LOW * Math.min(1.5, Math.max(1, fontScale));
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
    <Page title={title} ground="paper" onBack={onBack} footer={footer} testID={testID}>
      <Animated.View
        style={[
          styles.leaf,
          low && styles.tight,
          middle ? styles.middle : high && { paddingTop: Math.round(height * DOWN) },
          style,
          comes,
        ]}
      >
        {above}
        {picture ?? (icon ? <Patch icon={icon} size={PATCH[low ? 'low' : high ? 'high' : 'usual']} /> : null)}
        {heading || text ? (
          <View style={styles.words}>
            {heading ? (
              <Words kind="title" align="center" style={styles.text}>
                {heading}
              </Words>
            ) : null}
            {text ? (
              <Words
                kind={heading ? 'body' : 'strong'}
                align="center"
                color={heading ? 'soft' : 'ink'}
                style={styles.text}
              >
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

const styles = StyleSheet.create({
  leaf: { alignItems: 'stretch', gap: SPACE.normal, flexGrow: 1 },
  middle: { justifyContent: 'center' },
  tight: { gap: SPACE.medium },
  words: { gap: SPACE.small, alignItems: 'center' },
  // without it a long address reaches over both edges of the screen
  text: { maxWidth: '100%' },
  patch: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderStyle: 'dashed' },
});
