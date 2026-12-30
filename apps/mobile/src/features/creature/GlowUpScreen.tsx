import type { Creature, Species } from '@game/core';
import type { Translator } from '@game/i18n';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ZoomIn } from 'react-native-reanimated';
import type { Screens } from '../../contracts/nav.ts';
import type { StageCreature } from '../../contracts/stage.ts';
import { LightBurst } from '../../fx/index.ts';
import { nav, useAwake, useLeaveGuard } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import {
  Button,
  Card,
  FirstMoments,
  Heard,
  realmColours,
  SPACE,
  say,
  Tag,
  ThemeProvider,
  ThumbPad,
  TOUCH_BIG,
  toast,
  toSay,
  useSaid,
  useText,
  useTheme,
  Words,
} from '../../ui/index.ts';
import { Gone } from './Gone.tsx';
import { PaintedGlow } from './PaintedGlow.tsx';
import { onceSeen } from './rest.ts';

/** The light of the 3D picture needs 3.4 seconds. A timer of our own: a picture that is still loading must not hold anybody here. */
export const GLOW_MS = 3_600;
/** Time to see who has come out of the light, before words are written about it. */
const LOOK_MS = 1_200;
/** Whoever drums on the glass would sweep the great moment away: first there are the words, then comes the button. */
const READ_MS = 900;
/** So long both thumbs lie there. */
const HOLD_MS = 1_000;

type Phase = 'before' | 'glow' | 'after' | 'card' | 'hello';
type Thumb = 'big' | 'small';

/** The great moment: somebody grows up in a coat of light. */
export function GlowUpScreen({ params: { uid } }: { params: Screens['glowUp'] }) {
  // after the command the friend is already the new one, so its old self is remembered here
  const [before] = useState(() => {
    const { player, content } = useGame.getState();
    const creature = player.creatures[uid];
    const species = creature && content.speciesById.get(creature.speciesId);
    return creature && species ? { creature, species } : null;
  });
  const next = useGame((g) =>
    before?.species.glowUp ? g.content.speciesById.get(before.species.glowUp.to) : undefined,
  );
  const theme = useMemo(
    () =>
      before
        ? realmColours({ accent: before.species.tint[0], sky: ['#4d5aa8', '#ffc58f'], ground: '#e9b98a' })
        : undefined,
    [before],
  );
  if (!before) return <Gone />;
  return (
    <ThemeProvider realm={theme}>
      <Moment uid={uid} creature={before.creature} species={before.species} next={next ?? null} />
    </ThemeProvider>
  );
}

/** What is said when it does not work out in the last second: the clock has struck five, or a trade was answered. */
const sorry = (t: Translator, why: string | null): string =>
  why === 'invalid' ? t('creature.right') : t('common.error.notReady');

function Moment({
  uid,
  creature,
  species,
  next,
}: {
  uid: string;
  creature: Creature;
  species: Species;
  next: Species | null;
}) {
  const t = useText();
  const { calm, readAloud, language } = useTheme();
  const noPicture = useStageMissing();
  const { height } = useWindowDimensions();
  const low = height < 640;
  const forTwo = species.glowUp?.when === 'together';
  const [phase, setPhase] = useState<Phase>('before');
  const [isNew, setIsNew] = useState(false);
  const name = creature.nickname ?? species.name;
  /** Its new name, or the one that the family has given it: that one stays. */
  const called = creature.nickname ?? next?.name ?? species.name;
  useAwake();

  const giveUp = useCallback(
    (why: string | null): void => {
      toast({ text: sorry(t, why), icon: 'glow-up', key: 'creature' });
      nav.back();
    },
    [t],
  );
  const looked = useRef(false);
  useEffect(() => {
    if (looked.current) return;
    looked.current = true;
    const no = useGame.getState().wouldRefuse({ type: 'creature.glowup', uid, together: forTwo });
    if (no) giveUp(no);
  }, [uid, forTwo, giveUp]);

  const begun = useRef(false);
  const start = useCallback((): void => {
    if (begun.current) return;
    begun.current = true;
    const result = useGame.getState().run({ type: 'creature.glowup', uid, ...(forTwo ? { together: true } : {}) });
    if (!result.ok) return giveUp(result.error);
    setIsNew(result.events.some((event) => event.type === 'glowup' && event.isNew));
    services.audio.play('glow-up-build');
    services.haptics.play('medium');
    setPhase('glow');
  }, [uid, forTwo, giveUp]);

  // when somebody closes the app in the middle of the light, nothing is lost: the friend has already grown
  useLeaveGuard(phase === 'glow' ? () => false : null);
  useEffect(() => {
    if (phase !== 'glow') return;
    const timer = setTimeout(() => {
      services.audio.play('glow-up-burst');
      services.haptics.play('success');
      setPhase('after');
    }, GLOW_MS);
    return () => clearTimeout(timer);
  }, [phase]);
  // both count from the picture in which there is something to look at: a slow phone may need longer for that picture than the whole time
  useEffect(() => {
    if (phase !== 'after' && phase !== 'card') return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const forget = onceSeen(() => {
      timer = phase === 'after' ? setTimeout(setPhase, LOOK_MS, 'card') : setTimeout(setPhase, READ_MS, 'hello');
    });
    return () => {
      forget();
      clearTimeout(timer);
    };
  }, [phase]);
  const waiting = phase === 'before';
  const card = phase === 'card' || phase === 'hello';
  const question = t('creature.glowUp.ready', { name });
  useSaid(waiting && !forTwo ? question : null);
  const words = next ? toSay(next.name, next.moment) : '';
  useEffect(() => {
    if (!card || !words) return;
    AccessibilityInfo.announceForAccessibility(words);
    if (!readAloud) return;
    const stop = say({ text: words, language });
    return stop;
  }, [card, words, readAloud, language]);

  const from: StageCreature = {
    key: uid,
    speciesId: species.id,
    prismatic: creature.prismatic,
    size: creature.size,
  };
  if (!next) return null;
  const newPage = isNew ? (
    <Animated.View
      entering={calm ? FadeIn.duration(150) : ZoomIn.springify().damping(11).stiffness(260)}
      style={styles.page}
    >
      <Tag label={t('creature.glowUp.newPage')} icon="tab-album" colour="#f2a93b" strong />
    </Animated.View>
  ) : null;
  return (
    <View style={styles.screen} pointerEvents="box-none">
      {noPicture ? <View style={styles.dusk} pointerEvents="none" /> : null}
      <OnStage
        testID="glow-up-screen"
        scene={{ kind: 'glowup', from, to: next.id, step: card ? 'after' : phase }}
        {...(waiting ? { title: question, onBack: nav.back } : card ? { title: next.name } : {})}
        // on a low phone it hangs below the name, so that the longest moment has room on the card
        under={low && card ? newPage : null}
        instead={
          <PaintedGlow
            from={species}
            to={next}
            prismatic={creature.prismatic}
            step={card ? 'after' : phase}
            seconds={GLOW_MS / 1_000}
          />
        }
        panel={
          card ? (
            <Animated.View entering={FadeIn.duration(calm ? 0 : 260)} style={styles.card}>
              {low ? null : newPage}
              <Heard text={words}>
                <Words kind={low ? 'body' : 'story'} align="center">
                  {next.moment}
                </Words>
              </Heard>
            </Animated.View>
          ) : null
        }
        footer={
          waiting ? (
            forTwo ? (
              <TwoThumbs onBoth={start} low={low} />
            ) : (
              <>
                <Button
                  label={t('creature.glow.go')}
                  icon="glow-up"
                  size="big"
                  wide
                  colour={species.tint[1]}
                  feeling="success"
                  onPress={start}
                  testID="glow-start"
                />
                <NotNow />
              </>
            )
          ) : phase === 'hello' ? (
            <Animated.View entering={calm ? FadeIn.duration(150) : ZoomIn.springify().damping(14).stiffness(240)}>
              <Button
                label={t('creature.glowUp.hello', { name: called })}
                icon="emote-hi"
                size="big"
                wide
                feeling="success"
                onPress={nav.back}
                testID="glow-hello"
              />
            </Animated.View>
          ) : card ? (
            // the picture keeps its place until the button comes
            <View style={styles.soon} />
          ) : null
        }
      >
        {noPicture && phase === 'after' ? <LightBurst tints={['#fff3cf', species.tint[1], next.tint[0]]} /> : null}
      </OnStage>
      {(waiting && !forTwo) || phase === 'hello' ? <FirstMoments key={phase} /> : null}
    </View>
  );
}

const NotNow = () => {
  const t = useText();
  return (
    <Button label={t('common.button.notNow')} kind="secondary" feeling="back" onPress={nav.back} testID="not-now" />
  );
};

/** Two places, two people, one second. A thumb counts from the first moment on (`holds` in index.ts), one short touch does not. */
function TwoThumbs({ onBoth, low }: { onBoth: () => void; low: boolean }) {
  const t = useText();
  const { bigButtons, leftHanded } = useTheme();
  const [held, setHeld] = useState<Record<Thumb, boolean>>({ big: false, small: false });
  const both = held.big && held.small;
  useEffect(() => {
    if (!both) return;
    const timer = setTimeout(onBoth, HOLD_MS);
    return () => clearTimeout(timer);
  }, [both, onBoth]);
  const hold = (thumb: Thumb) => (on: boolean) => {
    if (on) {
      services.audio.unlock();
      services.haptics.play('soft');
      services.audio.play('rub-warm', { volume: 0.5 });
    }
    setHeld((now) => (now[thumb] === on ? now : { ...now, [thumb]: on }));
  };
  const line = t(
    both ? 'creature.glowUp.both' : held.big || held.small ? 'creature.glowUp.one' : 'creature.glowUp.two',
  );
  useSaid(line);
  const thumbs: Thumb[] = leftHanded ? ['small', 'big'] : ['big', 'small'];
  const share = low ? 0.74 : 1;
  return (
    <View style={styles.two}>
      <Card stitched={false} round={22} style={styles.line}>
        <Words kind="strong" align="center" accessibilityLiveRegion="polite">
          {line}
        </Words>
      </Card>
      <View style={styles.pads}>
        {thumbs.map((thumb, i) => (
          <ThumbPad
            key={thumb}
            label={t(`creature.glowUp.thumb.${thumb}`)}
            size={Math.round((thumb === 'big' ? 132 : 104) * share)}
            held={held[thumb]}
            onHold={hold(thumb)}
            toggles={bigButtons}
            turn={i}
            testID={`thumb-${thumb}`}
          />
        ))}
        {bigButtons ? <FirstMoments /> : null}
      </View>
      <View>
        <NotNow />
        <FirstMoments />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // the painted sky has no lamp that somebody could turn down
  dusk: {
    ...StyleSheet.absoluteFill,
    backgroundImage: 'radial-gradient(circle at 50% 42%, rgba(38,28,78,0.25) 0%, rgba(30,20,66,0.8) 75%)',
  },
  card: { gap: SPACE.small },
  page: { alignSelf: 'center' },
  soon: { height: TOUCH_BIG },
  two: { alignItems: 'center', gap: SPACE.medium },
  line: { paddingVertical: SPACE.small, paddingHorizontal: SPACE.normal },
  pads: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.huge },
});
