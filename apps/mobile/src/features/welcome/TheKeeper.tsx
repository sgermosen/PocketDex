import type { AvatarLook, BodySize } from '@game/core';
import { nickname } from '@game/core';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, ZoomIn } from 'react-native-reanimated';
import { services } from '../../services/index.ts';
import { OnStage, useStageApi } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  colours,
  Drawn,
  glide,
  IconButton,
  keeperDrawing,
  LookPicker,
  READING_WIDTH,
  RibbonTitle,
  rollLook,
  SPACE,
  say,
  TOUCH,
  useCrowded,
  useText,
  useTheme,
} from '../../ui/index.ts';
import type { Draft } from './keeper.ts';
import { lookOf, withLook } from './keeper.ts';
import { Stands } from './Stands.tsx';
import { Talk } from './Talk.tsx';

/** Points of the drawing, on a tablet without the 3D picture. */
const MOST = 460;
/** A smaller one says less than the row of choices below it. */
const LEAST = 72;
/** From this width on six tabs fit into the usual column, each as wide as a thumb. */
const WIDE = 430;
/** The drawing ends at the shoulders, so all of it is smaller for somebody small. */
const TALL: Record<BodySize, number> = { small: 0.74, medium: 0.87, tall: 1 };

export interface TheKeeperProps {
  draft: Draft;
  onChange(draft: Draft): void;
  onDone(): void;
  onFoot(points: number): void;
}

/** Beat 3. The keeper stands on the table and changes with every touch. */
export function TheKeeper({ draft, onChange, onDone, onFoot }: TheKeeperProps) {
  const t = useText();
  const { calm, leftHanded, readAloud, language } = useTheme();
  const profile = useGame((g) => g.player.profile);
  const guest = useGame((g) => g.player.guest);
  const look = lookOf(profile, draft);
  const name = draft.name ?? profile.nickname;
  const { width } = useWindowDimensions();
  const crowded = useCrowded();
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
  const hush = useRef<() => void>(undefined);
  useEffect(() => () => hush.current?.(), []);
  const rename = (): void => {
    services.audio.play('sticker-press');
    const next = nickname(Math.floor(Math.random() * 2 ** 31));
    onChange({ ...draft, name: next });
    // whoever cannot read wants to know who they are now
    if (readAloud) hush.current = say({ text: t.nickname(next), language });
  };
  const done = (): void => {
    useGame.getState().run({ type: 'profile.update', patch: { avatar: look, nickname: name } });
    onDone();
  };

  const narrow = width < WIDE;
  const size = Math.min(MOST, room * 0.94, width * 0.76);
  const surprise = (
    <IconButton
      icon="dice"
      label={t('onboarding.keeper.surprise')}
      colour={colours.honey}
      feeling={null}
      size={crowded ? TOUCH : 64}
      onPress={roll}
      testID="keeper-surprise"
    />
  );
  return (
    <OnStage
      scene={{ kind: 'showcase', subject: { keeper: { avatar: look, equipped: {} } } }}
      under={
        <Talk back={guest} text={t('onboarding.keeper.ask')} face="happy" beside={crowded ? surprise : undefined} />
      }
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
              onPress={rename}
              testID="keeper-rename"
            />
          </View>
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
        size < LEAST ? null : (
          <Animated.View
            key={rolls}
            entering={rolls && !calm ? ZoomIn.springify().damping(11).stiffness(260) : FadeIn.duration(200)}
          >
            <DrawnKeeper look={look} size={size} />
          </Animated.View>
        )
      }
    >
      <View
        style={styles.free}
        pointerEvents="box-none"
        onLayout={({ nativeEvent }) => setRoom(nativeEvent.layout.height)}
      >
        <Stands size={size} onFoot={onFoot} />
        {crowded ? null : (
          <View style={[styles.column, leftHanded && styles.mirrored]} pointerEvents="box-none">
            {surprise}
          </View>
        )}
      </View>
    </OnStage>
  );
}

/** The keeper of phones without the 3D picture. It grows and shrinks in front of the eyes, and always stands on the table. */
function DrawnKeeper({ look, size }: { look: AvatarLook; size: number }) {
  const { calm } = useTheme();
  const tall = useSharedValue(TALL[look.body]);
  useEffect(() => {
    tall.value = glide(TALL[look.body], calm);
  }, [look.body, calm, tall]);
  const grows = useAnimatedStyle(() => ({ transform: [{ scale: tall.value }] }));
  return (
    <Animated.View style={[styles.grows, grows]} testID="keeper-drawn">
      <Drawn drawing={keeperDrawing(look)} size={size} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grows: { transformOrigin: 'bottom' },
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
