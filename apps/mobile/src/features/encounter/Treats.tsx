import type { ItemId } from '@game/core';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { useGame } from '../../state/index.ts';
import { colours, Icon, IconButton, iconOr, SPACE, useText, useTheme, Words } from '../../ui/index.ts';

export interface TreatsProps {
  chosen: ItemId | null;
  /** The charm is in the hand already. */
  closed: boolean;
  onTreat(id: ItemId): void;
}

/** What is in the bag and tastes good. Nobody has to give anything, and a second touch puts it back. */
export function Treats({ chosen, closed, onTreat }: TreatsProps) {
  const t = useText();
  const { calm } = useTheme();
  const bag = useGame((g) => g.player.bag);
  const content = useGame((g) => g.content);
  const treats = content.items.filter(({ id, kind }) => kind === 'treat' && (bag[id] ?? 0) > 0);
  if (treats.length === 0) return null;
  return (
    <View style={styles.tray} testID="encounter-treats">
      <Words kind="label" style={styles.question}>
        {t('encounter.soothe.treats')}
      </Words>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.row}
      >
        {treats.map(({ id, icon, plural }) => (
          <View key={id}>
            <IconButton
              icon={iconOr(icon, 'gift')}
              label={t('encounter.soothe.treat', { name: plural, count: bag[id] ?? 0 })}
              size={56}
              held={chosen === id}
              disabled={closed && chosen !== id}
              {...(chosen === id ? {} : { badge: bag[id] ?? 0 })}
              onPress={() => onTreat(id)}
              testID={`treat-${id}`}
            />
            {chosen === id ? (
              <Animated.View
                style={styles.given}
                pointerEvents="none"
                entering={calm ? FadeIn.duration(150) : ZoomIn.springify().damping(12).stiffness(320)}
              >
                <Icon name="sign-check" size={18} color={colours.cream} />
              </Animated.View>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: '100%',
    paddingLeft: SPACE.normal,
    borderRadius: 24,
    backgroundColor: 'rgba(255,253,246,0.9)',
  },
  question: { maxWidth: 92 },
  scroll: { flexShrink: 1, flexGrow: 0 },
  row: { gap: SPACE.medium, paddingHorizontal: SPACE.medium, paddingTop: SPACE.small, paddingBottom: 6 },
  given: {
    position: 'absolute',
    top: -3,
    right: -5,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colours.paperLight,
    backgroundColor: colours.good,
  },
});
