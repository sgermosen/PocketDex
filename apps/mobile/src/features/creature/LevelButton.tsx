import { levelCost } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import type { IconName } from '../../ui/index.ts';
import { colours, Icon, SPACE, TOUCH, TOUCH_BIG, Toy, useText, useTheme, vinyl, Words } from '../../ui/index.ts';

export interface LevelButtonProps {
  /** The level that it has now. */
  level: number;
  onPress: () => void;
  /** big = the next step of the screen; small = beside the Glow-Up, for whoever wants to grow without changing. */
  size: 'big' | 'small';
  low: boolean;
}

/** One more level, with both prices on it. What the family has of them stands right above, at the top of the screen. */
export function LevelButton({ level, onPress, size, low }: LevelButtonProps) {
  const t = useText();
  const { accent } = useTheme();
  const { width } = useWindowDimensions();
  const cost = levelCost(level);
  const label = t('creature.level.up', { level: level + 1 });
  const said = t.list([
    t('common.count.thread', { count: cost.thread }),
    t('common.count.buttons', { count: cost.buttons }),
  ]);
  const big = size === 'big';
  const height = low ? TOUCH : TOUCH_BIG;
  const stacked = !big || width < 400;
  return (
    <Toy
      label={`${label}, ${said}`}
      onPress={onPress}
      colour={big ? accent : PAPER}
      round={low ? 24 : 28}
      thick={big && !low ? 8 : 6}
      // a level sounds, not every tap: see grow() of the screen
      feeling={null}
      style={[{ minHeight: height }, big && styles.wide]}
      faceStyle={[
        styles.face,
        {
          paddingHorizontal: big && !low ? SPACE.large : low ? SPACE.small : SPACE.medium,
          gap: low ? SPACE.tiny : SPACE.small,
        },
      ]}
      testID="level-up"
    >
      {big ? (
        <Icon name="medal" size={low ? 34 : 40} />
      ) : (
        <View style={styles.next}>
          <Icon name="medal" size={low ? 26 : 30} />
          <Words kind="number" lines={1} maxFontSizeMultiplier={1.1} style={styles.number}>
            {level + 1}
          </Words>
        </View>
      )}
      {big ? (
        <Words kind={low ? 'button' : 'buttonBig'} lines={2} align="center" style={styles.label}>
          {label}
        </Words>
      ) : null}
      <View style={[styles.prices, stacked && styles.stacked]}>
        <Price icon="thread" amount={t.number(cost.thread)} small={stacked} />
        <Price icon="buttons" amount={t.number(cost.buttons)} small={stacked} />
      </View>
    </Toy>
  );
}

function Price({ icon, amount, small }: { icon: IconName; amount: string; small: boolean }) {
  return (
    <View style={[styles.price, small && styles.little]}>
      <Icon name={icon} size={small ? 18 : 22} />
      <Words
        kind="number"
        color={colours.ink}
        lines={1}
        maxFontSizeMultiplier={1.1}
        style={small ? styles.number : undefined}
      >
        {amount}
      </Words>
    </View>
  );
}

const PAPER = {
  ...vinyl(colours.paper),
  light: '#ffffff',
  shade: colours.paperDeep,
  lip: colours.paperEdge,
  rim: '#b08a55',
};

const styles = StyleSheet.create({
  wide: { flex: 1 },
  face: { flexDirection: 'row', paddingVertical: 2 },
  next: { alignItems: 'center' },
  label: { flexShrink: 1 },
  number: { fontSize: 15, lineHeight: 18 },
  prices: { flexDirection: 'row', gap: SPACE.tiny },
  stacked: { flexDirection: 'column', gap: 2 },
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.tiny,
    paddingHorizontal: SPACE.small,
    minHeight: 32,
    borderRadius: 16,
    backgroundColor: colours.paperLight,
    borderWidth: 2,
    borderColor: 'rgba(43,37,64,0.25)',
  },
  little: { minHeight: 23, paddingHorizontal: 6, borderWidth: 1.5 },
});
