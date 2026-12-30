import type { ElementId, Encounter, ItemId, Species } from '@game/core';
import { BALANCE, miniGameFor } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { StageCue, StageScene } from '../../contracts/stage.ts';
import { SoothingGame } from '../../games/index.ts';
import type { Room } from '../../meet/index.ts';
import { CharmTable, FeelingQuestion, Middle, Painted, RibbonBoard, usePainted } from '../../meet/index.ts';
import { Covered } from '../../nav/Covered.tsx';
import { nav, useAwake, useInFront, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame, useWorld } from '../../state/index.ts';
import { Button, FirstMoments, GrownUpLine, IconButton, Speaker, useText, useTheme } from '../../ui/index.ts';
import { Answer } from './Answer.tsx';
import { canWait, helpFor, mistShown } from './beats.ts';
import { Colours } from './Colours.tsx';
import { FriendCard } from './FriendCard.tsx';
import { pauseOf } from './pace.ts';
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
  const inFront = useInFront();
  const stage = useStageApi();
  const missing = useStageMissing();
  const realm = useGame((g) => g.player.realm);
  const music = useGame((g) => (g.content.realmById.get(g.player.realm)?.theme.music ?? null) as MusicId | null);
  const { helper, ageBand } = useGame((g) => g.player.profile);

  const moves = usePainted();
  const { play } = moves;
  const [room, setRoom] = useState<Room | null>(null);
  const cue = useCallback((one: StageCue) => (missing ? play(one) : stage.cue(one)), [missing, play, stage]);
  const { scene, step, go, over, guess, found, soothe, seal, talk } = useMeeting(first, species, cue);
  const { beat, e } = scene;
  const mist = mistShown(scene);

  const asking = useLater(canWait(beat), over);
  const walksOn = useWorld((w) => !w.calm) && canWait(beat);
  /** Nobody misses a beat while a question is open, or while feet and eyes are needed for the way. */
  const waits = asking || walksOn;
  const runs = inFront && !waits;
  const { help, more } = useHelp(helper, e.round, runs && beat === 'soothe' && !scene.charm);
  const says = wickSays(scene, species, { helper, helped: help > 0, aloud: readAloud }, t);
  const soft = helpFor(species.element, e.charms);
  usePause(runs ? pauseOf(scene, says?.text ?? null, readAloud) : null, go);

  useAwake();
  useMusic(music, 1);
  useMistSound(mist, canWait(beat));
  useEffect(() => {
    services.audio.play(`voice-${species.mood}`);
  }, [species.mood]);

  /** It has what it needed. Nobody can draw around somebody who stomps. */
  const still = beat === 'ribbon' || beat === 'colours' || beat === 'card';
  const touchable = beat === 'feel' || beat === 'soothe' || beat === 'card';
  const touch = useFriendTouch(species, e.id, { friend: still, on: touchable, cue });
  const leave = useCallback(() => cue({ cue: 'leave', key: first.id }), [cue, first.id]);

  const picture: StageScene = {
    kind: 'encounter',
    creature: {
      key: e.id,
      speciesId: e.speciesId,
      prismatic: e.prismatic,
      size: e.size,
      ...(still ? { clip: 'idle' } : {}),
    },
    mist,
    realm,
    ...(scene.charm ? { charm: scene.charm } : {}),
  };
  const footer = walksOn ? (
    says && <StandStill />
  ) : says ? (
    <>
      {beat === 'answer' && scene.answer ? <Answer round={scene.answer.round} treat={scene.treat} /> : null}
      {beat === 'walk' && scene.trail > 0 ? <Way species={species} /> : null}
      <Speaker key="wick" {...says} />
      {beat === 'feel' ? (
        <>
          <FeelingQuestion feelings={e.feelings} mood={species.mood} onGuess={guess} onFound={found} />
          <GrownUpLine text={t('encounter.feel.how')} />
        </>
      ) : null}
      {beat === 'soothe' ? (
        <>
          <CharmTable
            key={e.round}
            charms={e.charms}
            chosen={scene.charm}
            glow={help === 2 && !scene.charm ? soft?.charm : null}
            onChoose={(id: ElementId) => step({ step: 'charm', id })}
          />
          <Treats
            chosen={scene.treat}
            closed={scene.charm !== null}
            onTreat={(id: ItemId) => step({ step: 'treat', id })}
          />
        </>
      ) : null}
      {beat === 'walk' ? <Walk onLeave={leave} onEnd={nav.back} /> : null}
    </>
  ) : beat === 'card' && scene.friend ? (
    <>
      <FriendCard species={species} friend={scene.friend} onTalk={talk} />
      <Button
        label={t('encounter.card.goOn')}
        icon="walk"
        size="big"
        wide
        onPress={nav.back}
        testID="encounter-go-on"
      />
    </>
  ) : null;

  return (
    <View style={styles.screen} pointerEvents="box-none">
      {missing ? (
        <Painted species={species} prismatic={e.prismatic} mist={mist} moves={moves} still={still} room={room} />
      ) : null}
      <OnStage
        scene={picture}
        under={
          // the card needs the whole height, and there is nothing left that could wait
          beat === 'card' ? null : (
            <TopRow
              later={canWait(beat)}
              rounds={
                beat === 'soothe' || beat === 'answer' ? { round: Math.min(e.round, e.rounds), rounds: e.rounds } : null
              }
              numbers={ageBand !== 'little'}
            />
          )
        }
        side={
          beat === 'soothe' && soft && !scene.charm && help < 2 && !walksOn ? (
            <IconButton icon="hint" label={t('encounter.soothe.help')} onPress={more} testID="encounter-help" />
          ) : null
        }
        footer={footer}
        testID={`beat-${beat}`}
      >
        <Middle onRoom={setRoom} />
        {(beat === 'meet' || beat === 'answer') && !walksOn ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={go}
            accessibilityRole="button"
            accessibilityLabel={t('common.button.next')}
            testID="encounter-on"
          />
        ) : null}
        {touchable && !walksOn ? (
          <Pressable
            style={styles.friend}
            // the stage knows better where its friend is, and a finger may turn the picture there
            pointerEvents={missing ? 'auto' : 'none'}
            onPress={touch}
            accessibilityRole="button"
            accessibilityLabel={still ? species.name : t(`encounter.hint.${species.mood}`)}
            testID="encounter-friend"
          />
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
  // as wide as somebody, so that the hint beside it has its own place
  friend: { position: 'absolute', top: 0, bottom: 0, alignSelf: 'center', width: '50%', maxWidth: 300 },
});
