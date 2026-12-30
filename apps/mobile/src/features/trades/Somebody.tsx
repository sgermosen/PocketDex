import type { OfferedCreature } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import { Icon, inSentences, Portrait, SHADOW, useText } from '../../ui/index.ts';

/** Whoever lies on a table. A Brumigo of a newer game has no face here yet, and nobody agrees to a surprise. */
export function Somebody({ offer, size }: { offer: OfferedCreature; size: number }) {
  const species = useGame((g) => g.content.speciesById.get(offer.speciesId));
  if (species) return <Portrait species={species} size={size} prismatic={offer.prismatic} />;
  return (
    <View style={[styles.unknown, { width: size, height: size, borderRadius: size / 2, padding: size * 0.055 }]}>
      <View style={[styles.mist, { borderRadius: size / 2 }]}>
        <Icon name="unknown" size={Math.round(size * 0.66)} />
      </View>
    </View>
  );
}

export interface Facts {
  /** The kind it belongs to. What a child has called it is nobody else's business. */
  name: string;
  /** Its level, and what is special about it. Nothing here compares. */
  facts: string;
  /** The same for a place with little room: the rainbow can be seen on the sticker, too. */
  brief: string;
  /** Both for the ear. */
  said: string;
  known: boolean;
}
/** begins = the level that it has with this player, when that is less than now. */
export function useFacts(offer: OfferedCreature | null, begins: number | null = null): Facts {
  const t = useText();
  const species = useGame((g) => (offer ? g.content.speciesById.get(offer.speciesId) : undefined));
  if (!offer) return { name: '', facts: '', brief: '', said: '', known: false };
  const name = species?.name ?? '?';
  const brief = [
    begins === null ? t('common.word.level', { level: offer.level }) : t('trade.levelWithYou', { level: begins }),
    ...(offer.size === 'normal' ? [] : [t(`common.size.${offer.size}`)]),
  ];
  const facts = [...brief, ...(offer.prismatic ? [t('common.word.prismatic')] : [])];
  return {
    name,
    facts: facts.join(' · '),
    brief: brief.join(' · '),
    said: inSentences([name, ...facts]),
    known: species !== undefined,
  };
}

const styles = StyleSheet.create({
  unknown: { backgroundColor: '#fffefb', boxShadow: SHADOW.low },
  mist: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#dfe8f4',
    backgroundImage: 'linear-gradient(160deg, #f2f6fc, #c6d4e8)',
  },
});
