import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import { Card, KeeperMedallion, QrCode, SPACE, useText, Words } from '../../ui/index.ts';
import { inHalves, isLarge } from './friends.ts';

/** Held out to somebody who stands beside you: face, picture and signs. The picture holds the eight signs and nothing else. */
export function OwnCard({ code }: { code: string }) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const { nickname, avatar } = useGame((g) => g.player.profile);
  const name = t.nickname(nickname);
  const [face, picture] = isLarge(width) ? [144, 264] : width < 360 || height < 640 ? [72, 148] : [88, 190];
  /** A long name takes two lines instead of touching the picture. */
  const beside = isLarge(width) ? face * 1.3 : face + SPACE.small;
  return (
    // the picture has a seam of its own
    <Card stitched={false} style={[styles.card, width < 360 && styles.narrow]} testID="own-card">
      <Words kind="strong" align="center">
        {t('friends.card.show')}
      </Words>
      <View style={styles.beside}>
        <View style={[styles.who, { width: beside }]}>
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
  beside: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
  who: { alignItems: 'center', gap: SPACE.small },
  // large letters see how much room there is, and shrink instead of running below the picture
  name: { alignSelf: 'stretch' },
  signs: { letterSpacing: 3 },
});
