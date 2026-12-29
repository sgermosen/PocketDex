import type { ItemId, Species } from '@game/core';
import { SOFT_SPOTS } from '@game/core';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { useGame } from '../../state/index.ts';
import type { IconName } from '../../ui/index.ts';
import { colours, ELEMENT_COLOURS, Icon, iconOr, mix, SHADOW, SPACE, Speaker, useText, useTheme } from '../../ui/index.ts';
import type { Round } from './beats.ts';
import { pauseFor } from './pace.ts';
import { usePause } from './use-pause.ts';

export interface AnswerProps {
  round: Round;
  treat: ItemId | null;
  species: Species;
  /** false while a question is open. */
  runs: boolean;
  onEnd(): void;
}

const SIGNS = { soft: 'soft-spot', plain: 'spark', prickly: 'mist' } as const satisfies Record<Round['effect'], IconName>;

/** What the charm has done, in one picture and one sentence. */
export function Answer({ round, treat, species, runs, onEnd }: AnswerProps) {
  const t = useText();
  const { readAloud } = useTheme();
  const item = useGame((g) => (treat ? g.content.itemById.get(treat) : undefined));
  const { charm, effect, favouriteTreat } = round;
  const line =
    effect === 'soft'
      ? t(`common.because.${species.element}.${SOFT_SPOTS[species.element][0].needs === charm ? 'first' : 'second'}`)
      : effect === 'prickly'
        ? t(`common.grumble.${species.element}`)
        : t(favouriteTreat ? 'encounter.soothe.favourite' : 'common.effect.plain');
  usePause(runs ? pauseFor(line, readAloud) : null, onEnd);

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
    <View style={styles.answer} testID={`answer-${effect}`}>
      <View style={styles.pictures} aria-hidden>
        <Badge icon={`element-${charm}`} colour={ELEMENT_COLOURS[charm].main} sign={SIGNS[effect]} />
        {item ? (
          <Badge
            icon={iconOr(item.icon, 'gift')}
            colour={colours.honey}
            sign={favouriteTreat ? 'heart' : 'spark'}
            turn={1}
          />
        ) : null}
      </View>
      <Speaker text={line} face={effect === 'soft' ? 'laughing' : effect === 'prickly' ? 'surprised' : 'happy'} />
    </View>
  );
}

function Badge({ icon, colour, sign, turn = 0 }: { icon: IconName; colour: string; sign: IconName; turn?: number }) {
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
  answer: { gap: SPACE.medium },
  pictures: { flexDirection: 'row', justifyContent: 'center', gap: SPACE.large },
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
