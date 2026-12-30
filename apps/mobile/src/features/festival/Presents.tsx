import type { Grant } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import type { Met } from '../../ui/index.ts';
import { CosmeticMedallion, Rewards, SPACE } from '../../ui/index.ts';

const SIZE = 32;
const WINDOW = 68;

/** What a task brings. Something to wear is shown as it is, not as a sign for "a hat": every festival has one that nobody finds elsewhere. */
export function Presents({ grants, met }: { grants: readonly Grant[]; met: Met }) {
  const content = useGame((g) => g.content);
  const wear = (grant: Grant) => (grant.type === 'cosmetic' ? content.cosmeticById.get(grant.id) : undefined);
  return (
    <View style={styles.presents}>
      <Rewards
        grants={grants.filter((grant) => !wear(grant))}
        content={content}
        met={met}
        size={SIZE}
        style={styles.others}
      />
      {grants.map((grant) => {
        const cosmetic = wear(grant);
        return cosmetic ? (
          <View key={cosmetic.id} accessible accessibilityRole="image" accessibilityLabel={cosmetic.name}>
            <CosmeticMedallion cosmetic={cosmetic} size={WINDOW} />
          </View>
        ) : null;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  presents: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: SPACE.small,
  },
  // operators may put more of them on one task than fit into one line
  others: { flexShrink: 1, justifyContent: 'flex-end' },
});
