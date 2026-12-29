import type { ItemId } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import { colours, ELEMENT_COLOURS, Icon, iconOr, mix, SHADOW, SPACE, useTheme } from '../../ui/index.ts';
import type { Round } from './beats.ts';

const SIGNS = { soft: 'heart', plain: 'spark', prickly: 'mist' } as const satisfies Record<Round['effect'], IconName>;

/** What the charm and the treat have done, as pictures. Wick has the words for it. */
export function Answer({ round, treat }: { round: Round; treat: ItemId | null }) {
  const item = useGame((g) => (treat ? g.content.itemById.get(treat) : undefined));
  const { charm, effect, favouriteTreat } = round;

  useEffect(() => {
    const { audio, haptics } = services;
    audio.play(`charm-${charm}`);
    haptics.play(effect === 'soft' ? 'success' : 'soft');
    const timers = [
      setTimeout(() => {
        if (effect !== 'plain') audio.play(effect === 'soft' ? 'soft-spot' : 'grumble');
      }, 320),
      setTimeout(() => audio.play('mist-thins'), 760),
    ];
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [charm, effect]);

  return (
    <View style={styles.row} aria-hidden testID={`answer-${effect}`}>
      <Given icon={`element-${charm}`} colour={ELEMENT_COLOURS[charm].main} sign={SIGNS[effect]} />
      {item ? (
        <Given
          icon={iconOr(item.icon, 'gift')}
          colour={colours.honey}
          sign={favouriteTreat ? 'heart' : 'spark'}
          turn={1}
        />
      ) : null}
    </View>
  );
}

function Given({ icon, colour, sign, turn = 0 }: { icon: IconName; colour: string; sign: IconName; turn?: number }) {
  const { calm } = useTheme();
  const pop = (delay: number) =>
    calm ? FadeIn.delay(delay).duration(200) : ZoomIn.delay(delay).springify().damping(11).stiffness(260);
  return (
    <Animated.View entering={pop(turn * 160)}>
      <View style={[styles.badge, { borderColor: mix(colour, colours.ink, 0.12) }]}>
        <Icon name={icon} size={52} />
      </View>
      <Animated.View style={styles.sign} entering={pop(320 + turn * 160)}>
        <Icon name={sign} size={38} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.large },
  badge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colours.paperLight,
    boxShadow: SHADOW.float,
  },
  sign: { position: 'absolute', right: -12, bottom: -8 },
});
