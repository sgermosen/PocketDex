import type { ElementId, Encounter, ItemId, Species } from '@game/core';
import { BALANCE, miniGameFor } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import type { StageCreature, StageScene } from '../../contracts/stage.ts';
import { SoothingGame } from '../../games/index.ts';
import type { Room } from '../../meet/index.ts';
import {
  CharmTable,
  FeelingQuestion,
  Middle,
  Painted,
  RibbonBoard,
  useModelMissing,
  usePainted,
} from '../../meet/index.ts';
import { Covered } from '../../nav/Covered.tsx';
import { useAwake, useInFront, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, RoomSigns, useCurtain, useRealRoom, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame, useWorld } from '../../state/index.ts';
import {
  Button,
  FirstMoments,
  GrownUpLine,
  IconButton,
  Speaker,
  TOUCH,
  useListens,
  useText,
  useTheme,
} from '../../ui/index.ts';
import { Answer } from './Answer.tsx';
import { canWait, helpFor, mistShown } from './beats.ts';
import { Colours } from './Colours.tsx';
import { FriendCard } from './FriendCard.tsx';
import { Onward } from './Onward.tsx';
import { pauseOf, TOUCH_MS } from './pace.ts';
import { StandStill } from './StandStill.tsx';
import { TopRow } from './TopRow.tsx';
import { Treats } from './Treats.tsx';
import { useFriendTouch } from './use-friend-touch.ts';
import { useHelp } from './use-help.ts';
import { useLater } from './use-later.ts';
import { useMeeting } from './use-meeting.ts';
import { useMistSound } from './use-mist-sound.ts';
import { usePause } from './use-pause.ts';
import { Walk, Way } from './Walk.tsx';
import { wickSays } from './wick.ts';

/** From the Mist to the true colours, one beat after the other. `first` is how the rules knew it when this screen was opened. */
export function Meeting({ first, species }: { first: Encounter; species: Species }) {
  const t = useText();
  const { readAloud } = useTheme();
  const listens = useListens();
  const inFront = useInFront();
  const { cue } = useStageApi();
  const noPicture = useStageMissing();
  const realm = useGame((g) => g.player.realm);
  const music = useGame((g) => (g.content.realmById.get(g.player.realm)?.theme.music ?? null) as MusicId | null);
  const { helper, ageBand } = useGame((g) => g.player.profile);

  const { scene, step, go, over, guess, touched, found, soothe, seal, talk } = useMeeting(first, species, cue);
  const { beat, e } = scene;
  const mist = mistShown(scene);

  /** It has what it needed. Nobody can draw around somebody who stomps. */
  const still = beat === 'ribbon' || beat === 'colours' || beat === 'card';
  const creature: StageCreature = {
    key: e.id,
    speciesId: e.speciesId,
    prismatic: e.prismatic,
    size: e.size,
    ...(still ? { clip: 'idle' } : {}),
  };
  const charm = scene.charm ? { charm: scene.charm } : {};
  // the same meeting in front of the camera, until the end or until somebody closes it
  const camera = useRealRoom({ mode: 'encounter', creature, mist, ...charm });
  const noModel = useModelMissing({
    species,
    creature: e.id,
    busy: beat === 'colours' || beat === 'walk',
  });
  const painted = noPicture || noModel;
  const [room, setRoom] = useState<Room | null>(null);
  const moves = usePainted(room, painted);
  const picture: StageScene = {
    kind: 'encounter',
    creature,
    mist,
    realm,
    painted,
    ...charm,
  };
  const [entering, setEntering] = useState(false);
  const enter = async (): Promise<void> => {
    setEntering(true);
    await camera.enter();
    setEntering(false);
  };
  /** Wick still looks for the floor, or tells what a finger on it does. One sentence at a time. */
  const looks = camera.open && (!camera.there || camera.hint === 'tap');
  /** A finger is on a toy or on the glass. Nothing may move below it: whatever else the camera has to say can wait so long. */
  const plays = (beat === 'game' || beat === 'ribbon') && !looks;

  const { asking, away } = useLater(canWait(beat), over, camera);
  const walksOn = useWorld((w) => !w.calm) && canWait(beat);
  /** Nobody misses a beat while a question is open, or while feet and eyes are needed for the way or for the floor. */
  const waits = asking || entering || looks || walksOn;
  const runs = inFront && !waits;
  const { help, more } = useHelp(helper, e.round, runs && beat === 'soothe' && !scene.charm);
  const says = wickSays(scene, species, { helper, helped: help > 0, aloud: readAloud }, t);
  const soft = helpFor(species, e.charms);
  // the Mist is thickest in the first second, and nobody can tell the feeling of somebody who has not come yet
  const seen = useCurtain() || beat !== 'meet';
  usePause(runs && seen ? pauseOf(scene, says?.text ?? null, listens) : null, go);

  useAwake();
  useMusic(music, 1);
  useMistSound(mist, canWait(beat));
  useEffect(() => {
    services.audio.play(`voice-${species.mood}`);
  }, [species.mood]);

  const touchable = beat === 'feel' || beat === 'soothe' || beat === 'card';
  const touch = useFriendTouch(species, e.id, { friend: still, on: touchable, cue });
  const leave = useCallback(() => cue({ cue: 'leave', key: first.id }), [cue, first.id]);

  const footer = looks ? null : walksOn ? (
    says && <StandStill />
  ) : says ? (
    <>
      {beat === 'answer' && scene.answer ? <Answer round={scene.answer.round} treat={scene.treat} /> : null}
      {beat === 'walk' && scene.trail > 0 ? <Way species={species} /> : null}
      <Speaker key="wick" {...says} />
      {beat === 'feel' ? (
        <>
          <FeelingQuestion
            feelings={e.feelings}
            mood={species.mood}
            before={scene.touched}
            onGuess={guess}
            onTouch={touched}
            onFound={found}
          />
          <GrownUpLine text={t('encounter.feel.how')} />
        </>
      ) : null}
      {beat === 'soothe' ? (
        <CharmTable
          key={e.round}
          charms={e.charms}
          chosen={scene.charm}
          glow={help === 2 && !scene.charm ? soft?.charm : null}
          onChoose={(id: ElementId) => step({ step: 'charm', id })}
          beside={(room) => (
            <Treats
              chosen={scene.treat}
              closed={scene.charm !== null}
              room={room}
              onTreat={(id: ItemId) => step({ step: 'treat', id })}
            />
          )}
        />
      ) : null}
      {beat === 'walk' ? <Walk onLeave={leave} onEnd={away} /> : null}
    </>
  ) : beat === 'card' && scene.friend ? (
    <>
      <FriendCard species={species} friend={scene.friend} onTalk={talk} />
      <Button label={t('encounter.card.goOn')} icon="walk" size="big" wide onPress={away} testID="encounter-go-on" />
    </>
  ) : null;

  return (
    <View style={styles.screen} pointerEvents="box-none">
      {painted ? (
        <Animated.View style={StyleSheet.absoluteFill} exiting={FadeOut.duration(300)} pointerEvents="none">
          <Painted species={species} prismatic={e.prismatic} mist={mist} moves={moves} still={still} room={room} />
        </Animated.View>
      ) : null}
      <OnStage
        scene={picture}
        // once it has found its way out, its name stands on a ribbon, and that is a heading already
        {...(beat === 'colours' || beat === 'card' ? {} : { spoken: t('shell.story.misted') })}
        under={
          // the card needs the whole height, and there is nothing left that could wait. Only a camera needs its way back until the end
          beat === 'card' && !camera.open ? null : (
            <>
              <TopRow
                later={canWait(beat)}
                onLater={away}
                door={
                  camera.open
                    ? { open: true, onPress: camera.leave }
                    : camera.can && canWait(beat) && !noModel
                      ? { open: false, onPress: () => void enter() }
                      : null
                }
                rounds={
                  beat === 'soothe' || beat === 'answer'
                    ? { round: Math.min(e.round, e.rounds), rounds: e.rounds }
                    : null
                }
                numbers={ageBand !== 'little'}
              />
              {/* on the way the sign with the shoe says it already */}
              <RoomSigns room={walksOn || plays ? { ...camera, hint: null } : camera} small />
            </>
          )
        }
        side={
          beat === 'soothe' && soft && !scene.charm && help < 2 && !walksOn && !looks ? (
            <IconButton icon="hint" label={t('encounter.soothe.help')} onPress={more} testID="encounter-help" />
          ) : null
        }
        footer={footer}
        testID={`beat-${beat}`}
      >
        <Middle onRoom={setRoom} />
        {(beat === 'meet' || beat === 'answer') && !walksOn && !looks ? (
          <Onward key={beat} after={TOUCH_MS[beat]} onPress={go} />
        ) : null}
        {touchable && !walksOn && !looks ? (
          <View style={styles.middle} pointerEvents="box-none">
            <Pressable
              style={styles.friend}
              // the stage knows better where its friend is, and a finger may turn the picture there
              pointerEvents={painted ? 'auto' : 'none'}
              onPress={touch}
              accessibilityRole="button"
              accessibilityLabel={still ? species.name : t(`encounter.hint.${species.mood}`)}
              testID="encounter-friend"
            />
          </View>
        ) : null}
        {walksOn && !says ? <StandStill over /> : null}
        <Covered on={waits}>
          {beat === 'game' ? (
            <SoothingGame
              key={e.round}
              spec={miniGameFor(species.mood, helper, species.rarity)}
              creature={e.id}
              tint={species.tint}
              onProgress={(share) => step({ step: 'play', share })}
              onDone={soothe}
            />
          ) : null}
          {beat === 'ribbon' || beat === 'colours' ? (
            <RibbonBoard
              seal={species.seal}
              tint={species.tint}
              tolerance={BALANCE.purify.helper[helper].tolerance}
              onDone={({ quality, duet }) => seal(quality, duet)}
            />
          ) : null}
        </Covered>
        {beat === 'colours' && scene.friend ? (
          <Colours species={species} friend={scene.friend} creature={e.id} music={music} cue={cue} onEnd={go} />
        ) : null}
      </OnStage>
      {/* whoever touched the Mist twice has not named a feeling. A game begins by itself, and there a finger may lie on it already */}
      {beat === 'game' ? null : <FirstMoments key={`${beat} ${e.round}`} />}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  middle: { ...StyleSheet.absoluteFill, flexDirection: 'row', justifyContent: 'center' },
  // as wide as somebody, so that the hint beside it has its own place. Behind a high card on a low screen a finger still finds it
  friend: { width: '50%', maxWidth: 300, minHeight: TOUCH },
});
