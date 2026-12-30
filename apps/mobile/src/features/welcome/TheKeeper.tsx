import type { AvatarLook } from '@game/core';
import { nickname } from '@game/core';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { OnStage, useStageApi } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  colours,
  Drawn,
  IconButton,
  keeperDrawing,
  LookPicker,
  READING_WIDTH,
  RibbonTitle,
  rollLook,
  SPACE,
  useText,
  useTheme,
} from '../../ui/index.ts';
import type { Draft } from './keeper.ts';
import { lookOf, withLook } from './keeper.ts';
import { Talk } from './Talk.tsx';

/** Points of the drawing, on a tablet without the 3D picture. */
const MOST = 460;
const NARROW = 340;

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
  const { width } = useWindowDimensions();
  const stage = useStageApi();
  /** Counts what the dice have done, so that the drawing can jump. */
  const [rolls, setRolls] = useState(0);
  /** Free height for the drawing. */
  const [room, setRoom] = useState(0);

  const move = (clip: 'wave' | 'happy'): void => {
    if (!calm) stage.cue({ cue: 'clip', key: 'keeper', clip });
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: it says hello once, as soon as the curtain opens
  useEffect(() => move('wave'), []);

  const change = (next: AvatarLook): void => {
    onChange(withLook(draft, look, next));
    move('happy');
  };
  const roll = (): void => {
    services.audio.play('sticker-press');
    change(rollLook(look, Math.random));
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

  const narrow = width < NARROW;
  return (
    <OnStage
      scene={{ kind: 'showcase', subject: { keeper: { avatar: look, equipped: {} } } }}
      under={<Talk back={guest} text={t('onboarding.keeper.ask')} face="happy" />}
      footer={
        <>
          <View style={styles.name} pointerEvents="box-none">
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
          {/* six tabs need a little more than the usual column of the smallest phones */}
          <Card stitched={false} style={[styles.card, narrow && styles.wider]}>
            <LookPicker look={look} onChange={change} />
          </Card>
          <Button
            label={t('onboarding.keeper.done')}
            icon="heart"
            size="big"
            wide
            feeling="success"
            onPress={done}
            testID="keeper-done"
          />
        </>
      }
      instead={
        <Animated.View
          key={rolls}
          entering={rolls && !calm ? ZoomIn.springify().damping(11).stiffness(260) : FadeIn.duration(200)}
        >
          <Drawn drawing={keeperDrawing(look)} size={Math.min(MOST, room * 0.94, width * 0.76)} />
        </Animated.View>
      }
    >
      <View
        style={styles.free}
        pointerEvents="box-none"
        onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}
      >
        <View style={[styles.column, leftHanded && styles.mirrored]} pointerEvents="box-none">
          <IconButton
            icon="dice"
            label={t('onboarding.keeper.surprise')}
            colour={colours.honey}
            feeling={null}
            size={64}
            onPress={roll}
            testID="keeper-surprise"
          />
        </View>
      </View>
    </OnStage>
  );
}

const styles = StyleSheet.create({
  free: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-end' },
  // on a tablet the dice stay near the keeper
  column: {
    width: '100%',
    maxWidth: READING_WIDTH,
    alignItems: 'flex-end',
    paddingHorizontal: SPACE.normal,
    paddingBottom: SPACE.small,
  },
  mirrored: { alignItems: 'flex-start' },
  name: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.small },
  ribbon: { flexShrink: 1 },
  card: { paddingVertical: SPACE.small, overflow: 'hidden' },
  wider: { marginHorizontal: -SPACE.small, paddingHorizontal: SPACE.small },
});
