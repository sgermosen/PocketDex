import type { StyleProp, ViewStyle } from 'react-native';
import { StyleSheet, View } from 'react-native';
import type { Feeling } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { isSign } from '../icons/names.ts';
import { Words } from '../text/Words.tsx';
import { colours, vinyl } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { TOUCH } from '../theme/tokens.ts';
import type { ButtonKind } from './Button.tsx';
import { toyColour } from './Button.tsx';
import { Toy } from './Toy.tsx';

export interface IconButtonProps {
  icon: IconName;
  /** Always read by screen readers; shown below the button with `caption`. */
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  colour?: string;
  size?: number;
  /** Shows the label below the button. */
  caption?: boolean;
  /** Something is waiting here. A number or just a dot; calm, no red alarm. */
  badge?: number | true;
  disabled?: boolean;
  held?: boolean;
  feeling?: Feeling | null;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Round toy with a picture. */
export function IconButton({
  icon,
  label,
  onPress,
  kind = 'secondary',
  colour,
  size = TOUCH,
  caption = false,
  badge,
  disabled = false,
  held = false,
  feeling = 'tap',
  style,
  testID,
}: IconButtonProps) {
  const { accent } = useTheme();
  const thick = size >= 72 ? 7 : 5;
  return (
    <View style={[styles.column, style]}>
      <Toy
        label={typeof badge === 'number' ? `${label}, ${badge}` : label}
        onPress={onPress}
        colour={toyColour(kind, accent, colour)}
        round={size / 2}
        thick={thick}
        disabled={disabled}
        held={held}
        feeling={feeling}
        testID={testID}
        // a toy is 56 points high at least: that would make an egg of a small round one
        style={{ width: size, height: size + thick, minWidth: size, minHeight: size + thick }}
      >
        <Icon name={icon} size={Math.round(size * (isSign(icon) ? 0.46 : 0.66))} />
      </Toy>
      {badge ? (
        <View style={[styles.badge, typeof badge === 'number' && styles.numbered]} pointerEvents="none">
          {typeof badge === 'number' ? (
            <Words
              kind="label"
              color={vinyl(colours.honey).on}
              lines={1}
              style={styles.number}
              maxFontSizeMultiplier={1.15}
            >
              {badge > 99 ? '99+' : badge}
            </Words>
          ) : null}
        </View>
      ) : null}
      {caption ? (
        <Words kind="label" align="center" lines={2} style={{ maxWidth: size + 32 }} aria-hidden>
          {label}
        </Words>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: { alignItems: 'center', gap: 2 },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 13,
    backgroundColor: colours.honey,
    borderWidth: 2,
    borderColor: colours.paperLight,
  },
  numbered: { minWidth: 26, height: 26, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  // a line that is higher than its box becomes a dot on every phone (ui/text/shrink.ts)
  number: { lineHeight: 18 },
});
