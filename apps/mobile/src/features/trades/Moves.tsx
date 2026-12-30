import type { AvatarLook, OfferedCreature } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { colours, Icon, inSentences, KeeperMedallion, SPACE, Words } from '../../ui/index.ts';
import { Somebody, useFacts } from './Somebody.tsx';

export interface Move {
  offer: OfferedCreature;
  /** Whoever it lives with afterwards. */
  to: AvatarLook;
  /** "Moves to Kind Kite". Left out: the words around the picture say it. */
  text?: string;
}

/** Who moves to whom, one line for each of the two. */
export function Moves({ moves, size = 72 }: { moves: readonly Move[]; size?: number }) {
  return (
    <View style={styles.moves}>
      {moves.map((move) => (
        <Line key={move.offer.uid} move={move} size={size} />
      ))}
    </View>
  );
}

function Line({ move: { offer, to, text }, size }: { move: Move; size: number }) {
  const { name, facts, said } = useFacts(offer);
  // on a very small phone the arrow and the face have to be enough, otherwise one line becomes five
  const narrow = useWindowDimensions().width < 360;
  return (
    <View style={styles.line} accessible accessibilityLabel={inSentences([said, ...(text ? [text] : [])])}>
      <Somebody offer={offer} size={size} />
      {text ? (
        <View style={styles.words}>
          <Words kind="strong">{name}</Words>
          <Words kind="label" color="soft">
            {narrow ? facts.replace(' · ', '\n') : facts}
          </Words>
          {narrow ? null : <Words kind="label">{text}</Words>}
        </View>
      ) : null}
      <Icon name="sign-next" size={Math.round(size * 0.36)} color={colours.inkSoft} />
      <KeeperMedallion avatar={to} size={Math.round(size * 0.8)} label="" />
    </View>
  );
}

const styles = StyleSheet.create({
  moves: { gap: SPACE.medium, alignSelf: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  words: { flexShrink: 1, flexGrow: 1 },
});
