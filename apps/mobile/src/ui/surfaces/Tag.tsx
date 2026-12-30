import { StyleSheet, View } from 'react-native';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/names.ts';
import { Words } from '../text/Words.tsx';
import { mix } from '../theme/colour-math.ts';
import { colours, vinyl } from '../theme/colours.ts';
import { useTheme } from '../theme/theme.tsx';
import { SPACE } from '../theme/tokens.ts';

export interface TagProps {
  label: string;
  icon?: IconName;
  colour?: string;
  /** strong = vinyl, soft = felt. */
  strong?: boolean;
  /** More than one: where there is little room a long name breaks, instead of getting small. */
  lines?: number;
}

/** Small label of felt: element, "new", number of friends. */
export function Tag({ label, icon, colour, strong = false, lines = 1 }: TagProps) {
  const { realm } = useTheme();
  const base = colour ?? realm.accent;
  const toy = vinyl(base);
  return (
    <View
      style={[
        styles.tag,
        lines > 1 && styles.several,
        strong
          ? { backgroundColor: toy.face, borderColor: toy.rim, boxShadow: `inset 0px 2px 0px ${toy.light}` }
          : { backgroundColor: mix(base, colours.paperLight, 0.78), borderColor: mix(base, colours.paper, 0.35) },
      ]}
    >
      {icon ? <Icon name={icon} size={20} color={strong ? toy.on : colours.ink} /> : null}
      <Words
        kind="label"
        lines={lines}
        align={lines > 1 ? 'center' : 'left'}
        color={strong ? toy.on : colours.ink}
        style={styles.label}
      >
        {label}
      </Words>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: SPACE.small + 2,
    borderRadius: 11,
    borderWidth: 2,
  },
  // without these two a browser makes the tag as wide as its longest word, and nothing would get smaller
  several: { paddingVertical: SPACE.tiny, maxWidth: '100%' },
  label: { flexShrink: 1, minWidth: 0 },
});
