import type { AvatarLook, OfferedCreature } from '@game/core';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { colours, Icon, inSentences, KeeperMedallion, SPACE, useText, Words } from '../../ui/index.ts';
import { Somebody, useFacts } from './Somebody.tsx';

export interface Move {
  offer: OfferedCreature;
  /** Whoever it lives with afterwards. */
  to: AvatarLook;
  /** "Moves to Kind Kite". Left out: the words around the picture say it. */
  text?: string;
  /** With which level it begins there, when that is less than now. */
  begins?: number | null;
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

/** "Bellota / del Sol" instead of "Bellota del / Sol": a short last word is not left alone in a line. */
const held = (text: string): string => text.replace(/ (\S{1,5})$/, '\u00a0$1');

/** On a page that has less room for each letter than this, the words get its whole width, below the pictures. */
const CROWDED = 380;

function Line({ move: { offer, to, text, begins }, size }: { move: Move; size: number }) {
  const t = useText();
  const { name, facts, said } = useFacts(offer);
  const lower = begins ? t('approvals.begins', { level: begins }) : null;
  const { width, fontScale } = useWindowDimensions();
  // on a very small phone the arrow and the face have to be enough, otherwise both answers slip below the edge
  const short = width < 360 && fontScale < 1.07;
  const below = !short && width / fontScale < CROWDED;
  const align = below ? 'center' : 'left';
  const words = text ? (
    <View style={below ? undefined : styles.words}>
      {/* every species is one long word: in two lines it would be torn apart */}
      <Words kind="strong" align={align} lines={1}>
        {name}
      </Words>
      <Words kind="label" color="soft" align={align}>
        {short ? facts.replace(' · ', '\n') : facts}
      </Words>
      {short ? null : (
        <Words kind="label" align={align}>
          {held(text)}
        </Words>
      )}
      {lower ? (
        <Words kind="label" align={align}>
          {held(lower)}
        </Words>
      ) : null}
    </View>
  ) : null;
  return (
    <View accessible accessibilityLabel={inSentences([said, ...(text ? [text] : []), ...(lower ? [lower] : [])])}>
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
