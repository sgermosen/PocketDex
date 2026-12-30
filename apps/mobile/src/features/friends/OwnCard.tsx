import { StyleSheet, View } from 'react-native';
import { useAwake } from '../../nav/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Card,
  Heard,
  KeeperMedallion,
  QrCode,
  READING_WIDTH,
  SPACE,
  useFreeWindow,
  useText,
  Words,
} from '../../ui/index.ts';
import { inHalves, isLarge } from './friends.ts';

/** Held out to somebody who stands beside you: face, picture and signs. The picture holds the eight signs and nothing else. */
export function OwnCard({ code }: { code: string }) {
  const t = useText();
  const { width, height } = useFreeWindow();
  const { nickname, avatar } = useGame((g) => g.player.profile);
  const name = t.nickname(nickname);
  // the other phone needs a while until it looks at this one, and nobody touches it in the meantime
  useAwake();
  const large = isLarge(width);
  /** On a phone of little height the friends below should be seen, too. */
  const low = height < 700;
  const face = large ? 144 : low || width < 380 ? 72 : 88;
  /** Another phone reads it, so it is as large as it can be while the name has its room beside it. */
  const picture = Math.min(
    large ? 264 : low ? 148 : 190,
    Math.round((Math.min(READING_WIDTH, width) - 2 * SPACE.normal) * 0.53),
  );
  return (
    // the picture has a seam of its own
    <Card stitched={false} style={[styles.card, width < 360 && styles.narrow]} testID="own-card">
      <Heard text={t('friends.card.show')}>
        <Words kind="strong" align="center">
          {t('friends.card.show')}
        </Words>
      </Heard>
      <View style={styles.beside}>
        <View style={[styles.who, { maxWidth: face * 1.3 }]}>
          <KeeperMedallion avatar={avatar} size={face} label={name} />
          <Words kind="label" align="center" style={styles.name} aria-hidden>
            {name}
          </Words>
        </View>
        <QrCode value={code} size={picture} label={t('friends.card.picture', { code: code.split('').join(' ') })} />
      </View>
      {/* whoever listens has heard them with the picture */}
      <Words kind="title" align="center" style={styles.signs} aria-hidden testID="own-code">
        {inHalves(code)}
      </Words>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: SPACE.medium },
  narrow: { paddingHorizontal: SPACE.small, paddingVertical: SPACE.medium },
  beside: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', gap: SPACE.small },
  who: { flexGrow: 1, flexShrink: 1, flexBasis: 0, alignItems: 'center', gap: SPACE.small },
  // large letters see how much room there is, and shrink instead of running below the picture
  name: { alignSelf: 'stretch' },
  signs: { letterSpacing: 3 },
});
