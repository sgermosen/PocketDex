import { nickname } from '@game/core';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { OnStage } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Drawn,
  IconButton,
  keeperDrawing,
  LookPicker,
  RibbonTitle,
  rollLook,
  SPACE,
  useText,
  useTheme,
} from '../../ui/index.ts';
import type { Draft } from './keeper.ts';
import { lookOf, withLook } from './keeper.ts';
import { Talk } from './Talk.tsx';

export interface TheKeeperProps {
  draft: Draft;
  onChange(draft: Draft): void;
  onDone(): void;
}

/** Beat 3. The keeper stands on the table and changes with every touch. */
export function TheKeeper({ draft, onChange, onDone }: TheKeeperProps) {
  const t = useText();
  const { calm, leftHanded } = useTheme();
  const profile = useGame((g) => g.player.profile);
  const guest = useGame((g) => g.player.guest);
  const look = lookOf(profile, draft);
  const name = draft.name ?? profile.nickname;
  /** Counts what the dice have done, so that the drawing can jump. */
  const [rolls, setRolls] = useState(0);

  const roll = (): void => {
    services.audio.play('sticker-press');
    onChange(withLook(draft, look, rollLook(look, Math.random)));
    setRolls(rolls + 1);
  };
  const rename = (): void => {
    services.audio.play('sticker-press');
    onChange({ ...draft, name: nickname(Math.floor(Math.random() * 2 ** 31)) });
  };
  const done = (): void => {
    useGame.getState().run({ type: 'profile.update', patch: { avatar: look, nickname: name } });
    onDone();
  };

  return (
    <OnStage
      scene={{ kind: 'showcase', subject: { keeper: { avatar: look, equipped: {} } } }}
      under={<Talk back={guest} text={t('onboarding.keeper.ask')} face="happy" />}
      side={
        <IconButton
          icon="dice"
          label={t('onboarding.keeper.surprise')}
          feeling={null}
          size={60}
          onPress={roll}
          style={styles.dice}
          testID="keeper-surprise"
        />
      }
      panel={<LookPicker look={look} onChange={(next) => onChange(withLook(draft, look, next))} />}
      footer={
        <Button
          label={t('onboarding.keeper.done')}
          icon="heart"
          size="big"
          wide
          feeling="success"
          onPress={done}
          testID="keeper-done"
        />
      }
      instead={
        <Animated.View
          key={rolls}
          entering={rolls && !calm ? ZoomIn.springify().damping(11).stiffness(260) : FadeIn.duration(200)}
        >
          <Drawn drawing={keeperDrawing(look)} size={200} />
        </Animated.View>
      }
    >
      <View style={[styles.name, leftHanded && styles.mirrored]} pointerEvents="box-none">
        <View
          style={styles.ribbon}
          accessible
          accessibilityLabel={t('onboarding.keeper.name', { name: t.nickname(name) })}
          testID="keeper-name"
        >
          <RibbonTitle title={t.nickname(name)} />
        </View>
        <IconButton
          icon="dice"
          label={t('onboarding.keeper.otherName')}
          feeling={null}
          size={48}
          onPress={rename}
          testID="keeper-rename"
        />
      </View>
    </OnStage>
  );
}

const styles = StyleSheet.create({
  // one row above the name
  dice: { marginBottom: 64 },
  name: {
    position: 'absolute',
    left: SPACE.normal,
    right: SPACE.normal,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACE.small,
  },
  mirrored: { flexDirection: 'row-reverse' },
  ribbon: { flexShrink: 1 },
});
