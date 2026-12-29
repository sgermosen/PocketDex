import type { ItemId } from '@game/core';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import { IconButton, iconOr, SPACE, useText, Words } from '../../ui/index.ts';

export interface TreatsProps {
  chosen: ItemId | null;
  /** The charm is in the hand already. */
  closed: boolean;
  onTreat(id: ItemId): void;
}

/** What is in the bag and tastes good. Nobody has to give anything, and a second touch puts it back. */
export function Treats({ chosen, closed, onTreat }: TreatsProps) {
  const t = useText();
  const bag = useGame((g) => g.player.bag);
  const content = useGame((g) => g.content);
  const treats = content.items.filter(({ id, kind }) => kind === 'treat' && (bag[id] ?? 0) > 0);
  if (treats.length === 0) return null;
  return (
    <View style={styles.tray} testID="encounter-treats">
      <Words kind="label" align="center">
        {t('encounter.soothe.treats')}
      </Words>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.row}
      >
        {treats.map(({ id, icon, plural }) => (
          <IconButton
            key={id}
            icon={iconOr(icon, 'gift')}
            label={t('encounter.soothe.treat', { name: plural, count: bag[id] ?? 0 })}
            size={56}
            held={chosen === id}
            disabled={closed && chosen !== id}
            {...(chosen === id ? {} : { badge: bag[id] ?? 0 })}
            onPress={() => onTreat(id)}
            testID={`treat-${id}`}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  tray: {
    gap: 2,
    paddingVertical: 6,
    borderRadius: 24,
    backgroundColor: 'rgba(255,253,246,0.9)',
  },
  scroll: { flexGrow: 0 },
  row: { flexGrow: 1, justifyContent: 'center', gap: SPACE.medium, paddingHorizontal: SPACE.medium, paddingTop: 4 },
});
