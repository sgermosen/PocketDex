/** Answers with somebody on them, so that nobody has to read before they know which one is theirs. */
import type { AvatarLook } from '@game/core';
import { StyleSheet, View } from 'react-native';
import { Card, colours, Drawn, FIGURES, Icon, keeperDrawing, SPACE, useText, Words } from '../../ui/index.ts';
import { FAR, useRoomFor } from './parts.tsx';

export interface FigureCardProps {
  looks: readonly AvatarLook[];
  /** Room for so many figures. Two cards with the same room have their words below each other. */
  places?: 1 | 2;
  colour: string;
  title: string;
  text: string;
  /** undefined = this answer is not possible, and `text` says why. */
  onPress: (() => void) | undefined;
  testID: string;
}
export function FigureCard({ looks, places = 1, colour, title, text, onPress, testID }: FigureCardProps) {
  const { low, high, crowded } = useRoomFor();
  const size = low ? 60 : high ? 148 : 108;
  const words = <Words style={[high && FAR]}>{text}</Words>;
  return (
    <Card
      look="felt"
      colour={colour}
      style={[styles.card, low && styles.narrow]}
      testID={testID}
      {...(onPress ? { onPress, label: `${title}. ${text}` } : {})}
    >
      <View style={[styles.line, low && styles.tight]}>
        <View style={{ width: size * (places === 2 ? 1.3 : 1), height: size }}>
          {looks.map((look, i) => (
            <View key={i} style={[styles.one, i > 0 ? styles.right : looks.length > 1 ? styles.left : styles.alone]}>
              <Drawn drawing={keeperDrawing(look)} size={size * (look.body === 'small' ? 0.74 : 1)} />
            </View>
          ))}
        </View>
        <View style={styles.words}>
          <Words kind={high ? 'title' : 'button'}>{title}</Words>
          {crowded ? null : words}
        </View>
        {onPress ? <Icon name="sign-next" size={low ? 20 : 24} color={colours.inkSoft} /> : null}
      </View>
      {crowded ? words : null}
    </Card>
  );
}

interface Answer {
  text: string;
  onPress: (() => void) | undefined;
  testID: string;
}
/** Who will play? Both phones ask it with the same two pictures, so that people find on the second one what they have seen on the first one. */
export function ChildOrGrownUp({ child, grownUp }: { child: Answer; grownUp: Answer }) {
  const t = useText();
  return (
    <>
      <FigureCard
        looks={[FIGURES.kid.look, FIGURES.little.look]}
        places={2}
        colour={FIGURES.little.colour}
        title={t('pairing.join.child')}
        {...child}
      />
      <FigureCard
        looks={[FIGURES.adult.look]}
        places={2}
        colour={FIGURES.adult.colour}
        title={t('pairing.join.grownUp')}
        {...grownUp}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.tiny, paddingVertical: SPACE.medium },
  narrow: { paddingHorizontal: SPACE.medium },
  line: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  tight: { gap: SPACE.small },
  one: { position: 'absolute', bottom: 0 },
  left: { left: 0 },
  right: { right: 0 },
  // the small ones do not fill their place
  alone: { left: 0, right: 0, alignItems: 'center' },
  words: { flex: 1, minWidth: 0, gap: SPACE.hair },
});
