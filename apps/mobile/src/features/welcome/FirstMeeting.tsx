import type { ElementId, Species } from '@game/core';
import { miniGameFor } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import type { StageScene } from '../../contracts/stage.ts';
import { SoothingGame } from '../../games/index.ts';
import {
  CharmTable,
  FeelingQuestion,
  Middle,
  Painted,
  pauseFor,
  RibbonBoard,
  useModelMissing,
  usePainted,
} from '../../meet/index.ts';
import { useInFront } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import type { SpeakerProps } from '../../ui/index.ts';
import { Button, FirstMoments, GrownUpLine, useCrowded, useText, useTheme } from '../../ui/index.ts';
import { FirstPage } from './FirstPage.tsx';
import { JoinsUs } from './JoinsUs.tsx';
import { Meadow } from './Meadow.tsx';
import type { Step } from './meeting.ts';
import { canGoBack, mistIn, PACE } from './meeting.ts';
import { rehearsalFor } from './rehearsal.ts';
import { BackButton, Talk } from './Talk.tsx';
import { useCurtain } from './use-curtain.ts';

/** Its name on the stage. It has no other one before the ribbon is tied. */
const KEY = 'first-friend';
/** The first ribbon of a life: half as strict as for the smallest children. */
const TOLERANCE = 1.5;
/** With less than this the sticker on the page is picture enough. */
const NO_ROOM = 120;
/** On a lower screen, counted in letters, two sentences would hide the one that they talk about. */
const LOW = 500;

export interface FirstMeetingProps {
  species: Species;
  music: MusicId | null;
  /** The ribbon is there: from now on there is no way back. */
  onTied(): void;
  onDone(): void;
}

/**
 * Beat 6. The first friend, with the pieces of a real meeting at the pace of the smallest. A rehearsal: no rule counts anything, every
 * answer is fine. What really happens is `starter.choose`.
 */
export function FirstMeeting({ species, music, onTied, onDone }: FirstMeetingProps) {
  const t = useText();
  const { readAloud } = useTheme();
  const inFront = useInFront();
  const crowded = useCrowded();
  const { height, fontScale } = useWindowDimensions();
  const { cue, onTap } = useStageApi();
  const missing = useStageMissing();
  const curtain = useCurtain();
  const realm = useGame((g) => g.player.realm);
  const [{ feelings, charms, soft }] = useState(() => rehearsalFor(species, useGame.getState().player.id));

  const [step, setStep] = useState<Step>('cloud');
  /** A face did not fit: Wick says what the body does. */
  const [hint, setHint] = useState(false);
  const [found, setFound] = useState(false);
  /** Was touched last. The soft one stays in the hand. */
  const [charm, setCharm] = useState<ElementId | null>(null);
  const [played, setPlayed] = useState(0);
  /** Everybody had time to see why it helped. */
  const [seen, setSeen] = useState(false);
  const mist = mistIn(step, played);
  /** It has what it needed. Nobody can draw around somebody who hops or turns away. */
  const still = step === 'ribbon' || step === 'colours' || step === 'page';

  const [room, setRoom] = useState<{ middle: number; height: number } | null>(null);
  const noModel = useModelMissing({ species, creature: KEY, busy: step === 'colours' });
  const painted = missing || noModel;
  const moves = usePainted(room, painted);

  const mood = t(`common.mood.${species.mood}`);
  const because = t(`common.because.${species.element}.first`);
  const says = ((): Pick<SpeakerProps, 'text' | 'face'> | null => {
    if (step === 'cloud' || step === 'feel') {
      if (found) return { text: t('encounter.feel.found', { mood }), face: 'laughing' };
      if (hint) return { text: t(`encounter.hint.${species.mood}`), face: 'calm' };
      // whoever cannot read has to hear the three words
      const [first = '', second = '', third = ''] = feelings.map((one) => t(`common.mood.${one}`));
      const question = readAloud
        ? t('encounter.feel.askAloud', { first, second: second.toLocaleLowerCase(), third: third.toLocaleLowerCase() })
        : t('encounter.feel.ask');
      const look =
        crowded || height / fontScale < LOW ? '' : `${t('onboarding.meeting.mist', { name: species.name })} `;
      return { text: `${look}${question}`, face: 'calm' };
    }
    if (step === 'need')
      return charm && charm !== soft
        ? { text: t('onboarding.meeting.nice'), face: 'happy' }
        : { text: t('encounter.soothe.ask'), face: 'calm' };
    return step === 'because' ? { text: because, face: 'laughing' } : null;
  })();

  const pause =
    step === 'cloud'
      ? // nobody can tell the feeling of somebody who has not come yet
        curtain
        ? PACE.cloud
        : null
      : step === 'feel' && found
        ? PACE.found
        : step === 'need' && charm === soft
          ? PACE.chosen
          : step === 'because'
            ? pauseFor(because)
            : null;
  const onward = useCallback(
    () => setStep((now) => (now === 'cloud' ? 'feel' : now === 'feel' ? 'need' : now === 'need' ? 'game' : 'ribbon')),
    [],
  );
  useEffect(() => {
    if (pause === null || !inFront) return;
    const timer = setTimeout(onward, pause);
    return () => clearTimeout(timer);
  }, [pause, inFront, onward]);

  /** Somebody touches it: a giggle or a sigh, and a small hop. */
  const say = useCallback(() => services.audio.play(`voice-${species.mood}`), [species.mood]);
  const poke = useCallback(() => {
    say();
    services.haptics.play('soft');
    cue({ cue: 'mistPuff' });
  }, [say, cue]);
  useEffect(() => say(), [say]);
  useEffect(() => onTap((tap) => (tap.on === 'creature' ? poke() : undefined)), [onTap, poke]);

  const choose = (id: ElementId): void => {
    if (charm === soft) return;
    setCharm(id);
    if (id === soft) return services.haptics.play('success');
    services.audio.play(`charm-${id}`);
    services.haptics.play('soft');
    cue({ cue: 'charm', element: id, effect: 'plain' });
  };
  const soothed = (): void => {
    setStep('because');
    cue({ cue: 'charm', element: soft, effect: 'soft' });
    services.haptics.play('success');
  };
  useLater(step === 'because', 0, () => services.audio.play(`charm-${soft}`));
  useLater(step === 'because', 320, () => services.audio.play('soft-spot'));
  useLater(step === 'because', 760, () => services.audio.play('mist-thins'));
  useLater(step === 'because', PACE.seen, () => setSeen(true));
  const leadOn = (): void => {
    if (seen) onward();
  };

  const tied = (): void => {
    // first what counts: whoever closes the game in the middle of the celebration has this friend all the same
    useGame.getState().run({ type: 'starter.choose', speciesId: species.id });
    onTied();
    setStep('colours');
  };
  const talk = (): void => {
    services.audio.play('heart-up');
    services.haptics.play('success');
    cue({ cue: 'hearts', key: KEY });
    useGame.getState().run({ type: 'talk', speciesId: species.id });
  };

  const scene: StageScene = {
    kind: 'encounter',
    realm,
    creature: { key: KEY, speciesId: species.id, ...(still ? { clip: 'idle' } : {}) },
    mist,
    painted,
    ...(charm === soft && step !== 'page' ? { charm: soft } : {}),
  };
  return (
    <View style={styles.screen} pointerEvents="box-none">
      {missing ? <Meadow light="inside" /> : null}
      {painted && !(step === 'page' && room && room.height < NO_ROOM) ? (
        <Animated.View style={StyleSheet.absoluteFill} exiting={FadeOut.duration(300)} pointerEvents="none">
          <Painted species={species} prismatic={false} mist={mist} moves={moves} still={still} room={room} />
        </Animated.View>
      ) : null}
      <OnStage
        scene={scene}
        under={says ? <Talk {...says} /> : canGoBack(step) ? <BackButton /> : null}
        footer={
          step === 'feel' ? (
            <>
              <FeelingQuestion
                feelings={feelings}
                mood={species.mood}
                onGuess={(guess) => setHint(guess !== species.mood)}
                onFound={() => {
                  setFound(true);
                  cue({ cue: 'hearts', key: KEY });
                }}
              />
              <GrownUpLine text={t('encounter.feel.how')} />
            </>
          ) : step === 'need' ? (
            <CharmTable charms={charms} glow={soft} chosen={charm === soft ? soft : null} onChoose={choose} />
          ) : step === 'because' ? (
            <CharmTable charms={[soft]} glow={soft} chosen={soft} onChoose={leadOn} />
          ) : step === 'page' ? (
            <>
              <FirstPage species={species} onTalk={talk} />
              <Button
                label={t('encounter.card.goOn')}
                icon="walk"
                size="big"
                wide
                onPress={onDone}
                testID="meeting-go-on"
              />
            </>
          ) : null
        }
        testID={`meeting-${step}`}
      >
        <Middle onRoom={setRoom} />
        {step === 'cloud' || step === 'feel' || step === 'need' || step === 'because' ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={step === 'because' ? leadOn : poke}
            pointerEvents={painted || step === 'because' ? 'auto' : 'none'}
            accessibilityRole="button"
            accessibilityLabel={step === 'because' ? t('common.button.next') : t(`encounter.hint.${species.mood}`)}
            testID="meeting-friend"
          />
        ) : null}
        {step === 'game' ? (
          <SoothingGame
            spec={miniGameFor(species.mood, 'little', species.rarity)}
            creature={KEY}
            tint={species.tint}
            onProgress={setPlayed}
            onDone={soothed}
          />
        ) : null}
        {step === 'ribbon' || step === 'colours' ? (
          <RibbonBoard seal={species.seal} tint={species.tint} tolerance={TOLERANCE} onDone={tied} />
        ) : null}
        {step === 'colours' ? (
          <JoinsUs species={species} creature={KEY} music={music} cue={cue} onEnd={() => setStep('page')} />
        ) : null}
      </OnStage>
      {/* the game begins without anybody: a finger may lie there already */}
      {step === 'game' ? null : <FirstMoments key={step} />}
    </View>
  );
}

/** Once, a while after something has begun. */
function useLater(on: boolean, ms: number, then: () => void): void {
  const latest = useRef(then);
  latest.current = then;
  useEffect(() => {
    if (!on) return;
    const timer = setTimeout(() => latest.current(), ms);
    return () => clearTimeout(timer);
  }, [on, ms]);
}

const styles = StyleSheet.create({ screen: { flex: 1 } });
