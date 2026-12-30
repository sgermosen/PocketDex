import type { StyleProp, ViewStyle } from 'react-native';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { feel } from '../feel.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { useCrowded } from '../text/crowded.ts';
import { toSay } from '../text/sentences.ts';
import { Words } from '../text/Words.tsx';
import { colours } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { ROUND, SPACE, TOUCH } from '../theme/tokens.ts';

export interface RowProps {
  title: string;
  /** One honest sentence about what it does. */
  text?: string | undefined;
  icon?: IconName;
  /** Instead of an icon: a portrait or a keeper medallion. */
  picture?: React.ReactNode;
  /** Right side: a toggle, a value, a button. */
  end?: React.ReactNode;
  /** For the ear, when a touch does something else than to open the next page: "Change the name". */
  hint?: string | undefined;
  onPress?: (() => void) | undefined;
  selected?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** One line of a list. With onPress it shows an arrow and the whole line can be touched. */
export function Row({
  title,
  text,
  icon,
  picture,
  end,
  hint,
  onPress,
  selected = false,
  disabled = false,
  style,
  testID,
}: RowProps) {
  const { fontScale } = useWindowDimensions();
  const crowded = useCrowded();
  const { far } = useTheme();
  // room for the longest words; with large letters the right side moves below them
  const words = { flexBasis: Math.round(100 * far * Math.min(fontScale, 1.7)) };
  const height = far > 1 && { minHeight: Math.round((TOUCH + 8) * far) };
  const inside = (
    <>
      {picture ?? (icon ? <Icon name={icon} size={Math.round((crowded ? 30 : 40) * far)} /> : null)}
      <View style={[styles.words, words]}>
        <Words kind="strong">{title}</Words>
        {text ? (
          <Words kind="label" color="soft">
            {text}
          </Words>
        ) : null}
      </View>
      {end ? (
        <View style={styles.end}>{end}</View>
      ) : onPress ? (
        <Icon name="sign-next" size={Math.round(22 * far)} color={colours.inkSoft} />
      ) : null}
    </>
  );
  if (!onPress) {
    return (
      <View testID={testID} style={[styles.row, height, !!end && styles.wraps, crowded && styles.close, style]}>
        {inside}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={text ? `${toSay(title)} ${text}` : title}
      {...(hint ? { accessibilityHint: hint } : {})}
      // unlike accessibilityState, browsers hear this as well
      aria-selected={selected}
      disabled={disabled}
      onPress={() => {
        feel.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.row,
        height,
        styles.touch,
        !!end && styles.wraps,
        crowded && styles.close,
        selected && styles.selected,
        pressed && styles.pressed,
        disabled && styles.off,
        style,
      ]}
    >
      {inside}
    </Pressable>
  );
}

/** Rows in one card, with a seam between them. */
export function Rows({ children }: { children: React.ReactNode }) {
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <View style={styles.list}>
      {items.map((child, i) => (
        <View key={i}>
          {i ? <View style={styles.between} /> : null}
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.medium,
    minHeight: TOUCH + 8,
    paddingVertical: SPACE.small,
    paddingHorizontal: SPACE.medium,
  },
  // a button or a switch moves below the words, but never the little arrow. A single line stands in the middle of the touch target, not at its top
  wraps: { flexWrap: 'wrap', alignContent: 'center' },
  close: { columnGap: SPACE.small },
  touch: { borderRadius: ROUND.medium },
  pressed: { backgroundColor: colours.paperDeep },
  selected: { backgroundColor: colours.paperDeep },
  off: { opacity: 0.5 },
  words: { flexGrow: 1, flexShrink: 1, gap: 2 },
  // flexShrink: otherwise the row never wraps on a phone (test/ui/rows-that-wrap.test.ts)
  end: { flexDirection: 'row', alignItems: 'center', marginLeft: 'auto', flexShrink: 1 },
  list: {
    borderRadius: ROUND.large,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: colours.paperEdge,
    backgroundColor: colours.paperLight,
    paddingVertical: SPACE.tiny,
  },
  between: {
    height: 0,
    marginHorizontal: SPACE.normal,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: colours.paperEdge,
  },
});
