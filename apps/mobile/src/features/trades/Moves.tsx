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

/** Large letters on a narrow page: the words get its whole width, below the pictures. */
const CROWDED = 300;

function Line({ move: { offer, to, text }, size }: { move: Move; size: number }) {
  const { name, facts, said } = useFacts(offer);
  const { width, fontScale } = useWindowDimensions();
  const below = width / fontScale < CROWDED;
  // on a very small phone the arrow and the face have to be enough, otherwise one line becomes five
  const narrow = width < 360 && !below;
  const align = below ? 'center' : 'left';
  const words = text ? (
    <View style={below ? undefined : styles.words}>
      {/* every species is one long word: in two lines it would be torn apart */}
      <Words kind="strong" align={align} lines={1}>
        {name}
      </Words>
      <Words kind="label" color="soft" align={align}>
        {narrow ? facts.replace(' · ', '\n') : facts}
      </Words>
      {narrow ? null : (
        <Words kind="label" align={align}>
          {text}
        </Words>
      )}
    </View>
  ) : null;
  return (
    <View accessible accessibilityLabel={inSentences([said, ...(text ? [text] : [])])}>
      <View style={styles.line}>
        <Somebody offer={offer} size={size} />
        {below ? null : words}
        <View style={styles.line} aria-hidden>
          <Icon name="sign-next" size={Math.round(size * 0.36)} color={colours.inkSoft} />
          <KeeperMedallion avatar={to} size={Math.round(size * 0.8)} label="" />
        </View>
      </View>
      {below ? words : null}
    </View>
  );
}

const styles = StyleSheet.create({
  moves: { gap: SPACE.medium, alignSelf: 'center', maxWidth: '100%' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  words: { flexShrink: 1, flexGrow: 1 },
});
