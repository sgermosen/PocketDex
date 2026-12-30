import type { Creature, Species } from '@game/core';
import { heartProgress, heartsOf } from '@game/core';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useGame } from '../../state/index.ts';
import {
  Card,
  Countless,
  colours,
  feel,
  Hearts,
  Icon,
  Portrait,
  SHADOW,
  SPACE,
  TOUCH,
  useText,
} from '../../ui/index.ts';

/** How it is: its level, its hearts, and the shape of the one it can become. A touch on the shape tells what that needs. */
export function Growing({
  creature,
  species,
  ready,
  onNext,
}: {
  creature: Creature;
  species: Species;
  /** Everything for the Glow-Up is there. */
  ready: boolean;
  onNext: () => void;
}) {
  const t = useText();
  const { width, height } = useWindowDimensions();
  const next = useGame((g) => (species.glowUp ? g.content.speciesById.get(species.glowUp.to) : undefined));
  const met = useGame((g) => !!next && (g.player.album[next.id]?.purified ?? 0) > 0);
  const narrow = width < 360;
  const round = height < 640 ? 40 : 50;
  return (
    <Card stitched={false} round={30} style={[styles.card, narrow && styles.tight]}>
      <View style={styles.level}>
        <Icon name="medal" size={narrow ? 24 : 30} />
        <Countless
          value={creature.level}
          format={(level) => t('common.word.level', { level })}
          maxFontSizeMultiplier={1.15}
          testID="level"
        />
      </View>
      <Hearts
        value={heartsOf(creature.love) + (heartsOf(creature.love) < HEARTS ? heartProgress(creature.love) : 0)}
        size={narrow ? 20 : 26}
        label={t('creature.hearts', { have: heartsOf(creature.love), need: HEARTS })}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(next ? 'creature.next' : 'creature.right')}
        hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
        onPress={() => {
          feel.open();
          onNext();
        }}
        style={({ pressed }) => [
          styles.next,
          { width: Math.max(44, round), height: Math.max(44, round) },
          pressed && styles.pressed,
        ]}
        testID="next-form"
      >
        {next ? (
          <View
            style={[styles.ring, { borderRadius: round, borderColor: ready ? colours.honey : colours.paperEdge }]}
            aria-hidden
          >
            <Portrait species={next} look={met ? 'friend' : 'shape'} size={round - 4} />
          </View>
        ) : (
          <Icon name="star" size={round - 6} />
        )}
        {ready ? (
          <View style={styles.ready}>
            <Icon name="spark" size={22} />
          </View>
        ) : null}
      </Pressable>
    </Card>
  );
}

const HEARTS = 5;

const styles = StyleSheet.create({
  card: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.medium,
    paddingVertical: 1,
    paddingLeft: SPACE.medium,
    paddingRight: SPACE.small,
    minHeight: TOUCH - 8,
  },
  tight: { gap: 6 },
  level: { flexDirection: 'row', alignItems: 'center', gap: SPACE.tiny },
  next: { alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.92 }] },
  ring: { borderWidth: 3, boxShadow: SHADOW.low },
  ready: { position: 'absolute', right: -5, top: -5 },
});
