import type { Trail } from '@game/core';
import { StyleSheet } from 'react-native';
import { useGame } from '../../state/index.ts';
import { Card, Portrait, SPACE, useText, Words } from '../../ui/index.ts';

/** Somebody who needed a little walk. Its colours and its name belong to the moment in which its Mist goes: until then it is a face in the Mist. */
export function FurtherOn({ trail: { speciesId, metersLeft } }: { trail: Trail }) {
  const t = useText();
  const species = useGame((g) => g.content.speciesById.get(speciesId));
  const friend = useGame((g) => (g.player.album[speciesId]?.purified ?? 0) > 0);
  if (!species) return null;
  const distance = t.distance(Math.ceil(metersLeft));
  return (
    <Card look="felt" round={18} style={styles.card}>
      <Portrait species={species} look={friend ? 'friend' : 'misted'} size={36} bare />
      <Words kind="label" style={styles.words} testID="trail">
        {friend ? t('home.near.trail', { name: species.name, distance }) : t('home.near.trailInMist', { distance })}
      </Words>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: SPACE.small, padding: 6 },
  words: { flexShrink: 1, paddingRight: SPACE.small },
});
