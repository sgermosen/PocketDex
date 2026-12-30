import type { Species } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { Button, Card, Icon, Portrait, SPACE, useText, useTheme } from '../../ui/index.ts';

const PRINTS = [0, 1, 2, 3];
/** Until it is out of the picture. */
const GONE_MS = 900;

/** The same way as a picture: walk, follow the prints, there it is. The globe shows its little face again. */
export function Way({ species }: { species: Species }) {
  const { calm } = useTheme();
  const pop = (turn: number) =>
    calm
      ? FadeIn.duration(300)
      : ZoomIn.delay(GONE_MS + turn * 220)
          .springify()
          .damping(12)
          .stiffness(240);
  return (
    <View style={styles.row} aria-hidden testID="walk-way">
      <Card look="felt" round={40} style={styles.way}>
        <Icon name="walk" size={44} />
        {PRINTS.map((turn) => (
          <Animated.View key={turn} entering={pop(turn)} style={turn % 2 ? styles.left : styles.right}>
            <Icon name="paw" size={18} style={styles.print} />
          </Animated.View>
        ))}
        <Animated.View entering={pop(PRINTS.length)}>
          <Portrait species={species} look="misted" size={60} />
        </Animated.View>
      </Card>
    </View>
  );
}

/** Its rounds are over. Nobody did anything wrong, nothing is lost and nothing is offered: it only needs a little walk. */
export function Walk({ onLeave, onEnd }: { onLeave(): void; onEnd(): void }) {
  const t = useText();
  useEffect(() => {
    services.audio.play('slips-away');
    onLeave();
  }, [onLeave]);
  return (
    <Button label={t('encounter.card.goOn')} icon="walk" size="big" wide onPress={onEnd} testID="encounter-go-on" />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center' },
  way: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACE.small,
    paddingVertical: SPACE.tiny,
    paddingLeft: SPACE.normal,
    paddingRight: SPACE.tiny,
  },
  // whoever walks to the right leaves prints that point there
  print: { transform: [{ rotate: '90deg' }] },
  left: { marginTop: -12 },
  right: { marginTop: 12 },
});
