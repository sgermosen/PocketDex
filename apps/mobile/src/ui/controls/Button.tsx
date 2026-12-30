import type { StyleProp, ViewStyle } from 'react-native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import type { Feeling } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Words } from '../text/Words.tsx';
import type { Vinyl } from '../theme/colours.ts';
import { colours, vinyl } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { SPACE, TOUCH, TOUCH_BIG } from '../theme/tokens.ts';
import { Toy } from './Toy.tsx';

/** primary = the one next step; secondary = other good choices; quiet = "not now"; danger = cannot be undone. */
export type ButtonKind = 'primary' | 'secondary' | 'quiet' | 'danger';

export interface ButtonProps {
  label: string;
  /** Every action has a picture. Only plain dialogs for grown-ups may leave it out. */
  icon?: IconName;
  /** The very thing that it is about, in the place of the icon: this hat, not any hat. */
  picture?: React.ReactNode;
  kind?: ButtonKind;
  /** big = the next step of the screen, 72 dp high. */
  size?: 'normal' | 'big';
  /** Already formatted: "120" with the buttons icon, or the price text of the app store. said = for the ear, which sees no icon: "120 buttons". */
  price?: { text: string; icon?: IconName; said?: string };
  /** Another toy colour, for example the element of a charm. */
  colour?: string;
  onPress?: () => void;
  disabled?: boolean;
  /** Turns a wheel and ignores touches until the answer is there. */
  busy?: boolean;
  /** Fills the width of its place. */
  wide?: boolean;
  /** 1 = the words shrink a little instead of taking a second line: beside a button that has to stay the largest. */
  lines?: 1 | 2;
  feeling?: Feeling | null;
  hint?: string;
  /** For the ear instead of the label, when the words are only clear beside a picture: "Bumblebee Suit, MX$59.00". */
  said?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const PAPER_TOY: Vinyl = {
  ...vinyl(colours.paper),
  light: '#ffffff',
  shade: colours.paperDeep,
  lip: colours.paperEdge,
  rim: '#b08a55',
};
export const toyColour = (kind: ButtonKind, accent: Vinyl, own?: string): Vinyl =>
  own ? vinyl(own) : kind === 'primary' ? accent : kind === 'danger' ? vinyl(colours.stop) : PAPER_TOY;

export function Button({
  label,
  icon,
  picture,
  kind = 'primary',
  size = 'normal',
  price,
  colour,
  onPress,
  disabled = false,
  busy = false,
  wide = false,
  lines = 2,
  feeling = 'tap',
  hint,
  said,
  style,
  testID,
}: ButtonProps) {
  const { accent } = useTheme();
  const big = size === 'big';
  const flat = kind === 'quiet';
  const made = toyColour(kind, accent, colour);
  const height = big ? TOUCH_BIG : TOUCH;
  return (
    <Toy
      label={said ?? (price ? `${label}, ${price.said ?? price.text}` : label)}
      hint={hint}
      onPress={onPress}
      colour={
        flat
          ? {
              ...made,
              face: 'transparent',
              light: 'transparent',
              shade: 'transparent',
              lip: 'transparent',
              rim: 'transparent',
              on: colours.ink,
            }
          : made
      }
      round={big ? 28 : 22}
      thick={flat ? 0 : big ? 8 : 6}
      disabled={disabled || busy}
      state={{ busy }}
      feeling={feeling}
      testID={testID}
      style={[{ minHeight: height }, wide ? styles.wide : styles.hug, style]}
      faceStyle={[
        styles.face,
        { minHeight: height - (flat ? 0 : big ? 8 : 6), paddingHorizontal: big ? SPACE.large : SPACE.normal },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={made.on} />
      ) : (
        (picture ?? (icon ? <Icon name={icon} size={big ? 40 : 30} /> : null))
      )}
      <Words
        kind={big ? 'buttonBig' : 'button'}
        lines={lines}
        align="center"
        style={[styles.label, flat && styles.underlined]}
      >
        {label}
      </Words>
      {price ? (
        <View style={styles.price}>
          {price.icon ? <Icon name={price.icon} size={22} /> : null}
          <Words kind="number" color={colours.ink} lines={1}>
            {price.text}
          </Words>
        </View>
      ) : null}
    </Toy>
  );
}

const styles = StyleSheet.create({
  wide: { alignSelf: 'stretch' },
  hug: { alignSelf: 'center', maxWidth: '100%' },
  face: { flexDirection: 'row', gap: SPACE.small, paddingVertical: 6 },
  // minWidth: in a browser a word would keep its width and push the picture aside, a phone makes its letters smaller
  label: { flexShrink: 1, minWidth: 0 },
  underlined: { textDecorationLine: 'underline', textDecorationColor: colours.inkFaint },
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.tiny,
    marginLeft: SPACE.tiny,
    paddingHorizontal: SPACE.small,
    minHeight: 32,
    borderRadius: 16,
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: 'rgba(43,37,64,0.25)',
  },
});
