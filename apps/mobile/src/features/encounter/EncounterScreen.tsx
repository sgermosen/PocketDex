import type { ElementId, Encounter, GameEvent, ItemId, MoodId, Species } from '@game/core';
import { BALANCE, miniGameFor } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { StageCue, StageScene } from '../../contracts/stage.ts';
import { SoothingGame } from '../../games/index.ts';
import { CharmTable, FeelingQuestion, Middle, Painted, pauseFor, RibbonBoard, usePainted } from '../../meet/index.ts';
import { nav, useAwake, useInFront, useLeaveGuard, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame } from '../../state/index.ts';
import { ask, Button, GrownUpLine, IconButton, Speaker, useText, useTheme } from '../../ui/index.ts';
import { Answer } from './Answer.tsx';
import type { Step } from './beats.ts';
import { begin, canWait, helpFor, mistShown, next } from './beats.ts';
import { Colours } from './Colours.tsx';
import { FriendCard } from './FriendCard.tsx';
import { CHOSEN_MS, FOUND_MS, MEET_MS } from './pace.ts';
import { TopRow } from './TopRow.tsx';
import { Treats } from './Treats.tsx';
import { useHelp } from './use-help.ts';
import { useMistSound } from './use-mist-sound.ts';
import { usePause } from './use-pause.ts';
import { Walk } from './Walk.tsx';
import { wickSays } from './wick.ts';

/** Somebody sits in the Mist. The rules know who it is; without them there is nothing to see here. */
export function EncounterScreen() {
  const [met] = useState(() => {
    const { player, content } = useGame.getState();
    const species = player.encounter ? content.speciesById.get(player.encounter.speciesId) : undefined;
    return player.encounter && species ? { first: player.encounter, species: species.id } : null;
  });
  useEffect(() => {
    if (met) return;
    // somebody from a newer version of the album: it waits outside until this phone knows it as well
    useGame.getState().run({ type: 'purify.leave' });
    nav.back();
  }, [met]);
  const species = useGame((g) => (met ? g.content.speciesById.get(met.species) : undefined));
  return met && species ? <Meeting first={met.first} species={species} /> : null;
}

function Meeting({ first, species }: { first: Encounter; species: Species }) {
  const t = useText();
  const { readAloud } = useTheme();
  const inFront = useInFront();
  const stage = useStageApi();
  const missing = useStageMissing();
  const run = useGame((g) => g.run);
  const realm = useGame((g) => g.player.realm);
  const tune = useGame((g) => g.content.realmById.get(g.player.realm)?.theme.music) as MusicId | undefined;
  const { helper, ageBand } = useGame((g) => g.player.profile);

  const [scene, setScene] = useState(() => begin(first));
  const step = useCallback((one: Step) => setScene((now) => next(now, one)), []);
  const go = useCallback(() => step({ step: 'go' }), [step]);
  const { beat, e } = scene;
  const mist = mistShown(scene);

  const moves = usePainted();
  const { play } = moves;
  const [room, setRoom] = useState<{ middle: number; height: number } | null>(null);
  const cue = useCallback((one: StageCue) => (missing ? play(one) : stage.cue(one)), [missing, play, stage]);

  /** The rules have moved on without this screen, for example on another phone of the family. */
  const [over, setOver] = useState(false);
  const [asking, setAsking] = useState(false);
  const later = async (): Promise<boolean> => {
    setAsking(true);
    const yes = await ask({
      title: t('encounter.leave.ask'),
      icon: 'emote-wait',
      yes: { label: t('encounter.leave.yes'), icon: 'emote-hi' },
      no: { label: t('encounter.leave.no') },
    });
    if (yes) run({ type: 'purify.leave' });
    else setAsking(false);
    return yes;
  };
  useLeaveGuard(!over && canWait(beat) ? later : null);
  useEffect(() => {
    if (over) nav.back();
  }, [over]);

  /** While something lies over the picture nobody misses a beat. */
  const runs = inFront && !asking;
  const { help, more } = useHelp(helper, e.round, runs && beat === 'soothe' && !scene.charm);
  const says = wickSays(scene, species, { helper, helped: help > 0, aloud: readAloud }, t);
  const soft = helpFor(species.element, e.charms);

  /** A sentence that is read to somebody is never cut off. */
  const heard = readAloud && says ? pauseFor(says.text, true) : 0;
  const pause =
    beat === 'meet'
      ? Math.max(MEET_MS, heard)
      : beat === 'feel' && scene.found
        ? Math.max(FOUND_MS, heard)
        : beat === 'soothe' && scene.charm
          ? CHOSEN_MS
          : beat === 'answer' && says
            ? pauseFor(says.text, readAloud)
            : null;
  usePause(runs ? pause : null, go);

  useAwake();
  useMusic(tune ?? null, 1);
  useMistSound(mist, canWait(beat));
  useEffect(() => {
    services.audio.play(`voice-${species.mood}`);
  }, [species.mood]);

  /** One command and what the rules answer. null = there is nothing to answer any more. */
  const send = (command: Parameters<typeof run>[0]): readonly GameEvent[] | null => {
    const done = run(command);
    return done.ok ? done.events : null;
  };
  const guess = (one: MoodId): void => {
    const events = send({ type: 'purify.feeling', guess: one });
    const now = useGame.getState().player.encounter;
    if (events && now) step({ step: 'guessed', now });
    else setOver(true);
  };
  const found = (): void => {
    cue({ cue: 'hearts', key: e.id });
    step({ step: 'found' });
  };
  const soothe = (score: number): void => {
    const { charm, treat } = scene;
    if (!charm) return;
    const events =
      (treat ? send({ type: 'purify.round', charm, treat, score }) : null) ??
      // without a treat, or somebody has given it away in the meantime
      send({ type: 'purify.round', charm, score });
    const round = events?.find((event) => event.type === 'encounter.round');
    if (!events || !round) return setOver(true);
    cue({ cue: 'charm', element: charm, effect: round.effect });
    step({ step: 'soothed', events, now: useGame.getState().player.encounter });
  };
  const seal = (quality: number, duet: boolean): void => {
    const events = send({ type: 'purify.seal', quality, duet });
    if (events) step({ step: 'sealed', events });
    else setOver(true);
  };
  const talk = (): void => {
    services.audio.play('heart-up');
    services.haptics.play('success');
    cue({ cue: 'hearts', key: e.id });
    // already told on another phone of the family: the talk was good all the same
    run({ type: 'talk', speciesId: species.id });
  };
  const leave = useCallback(() => cue({ cue: 'leave', key: first.id }), [cue, first.id]);

  /** It has what it needed. Nobody can draw around somebody who stomps. */
  const still = beat === 'ribbon' || beat === 'colours' || beat === 'card';
  /** Children touch what they love: it answers with its voice and a hop, and a friend shows its trick once more. */
  const open = beat === 'feel' || beat === 'soothe' || beat === 'card';
  const touch = useCallback(() => {
    services.haptics.play('soft');
    services.audio.play(still ? 'voice-happy' : `voice-${species.mood}`);
    cue(still ? { cue: 'trick', key: first.id, trick: species.trick.id } : { cue: 'mistPuff' });
  }, [still, species, first.id, cue]);
  useEffect(() => {
    if (open) return stage.onTap((tap) => void (tap.on === 'creature' && touch()));
  }, [open, stage, touch]);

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
  const footer = says ? (
    <>
      {beat === 'answer' && scene.answer ? <Answer round={scene.answer.round} treat={scene.treat} /> : null}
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
          beat === 'soothe' && soft && !scene.charm && help < 2 ? (
            <IconButton icon="hint" label={t('encounter.soothe.help')} onPress={more} testID="encounter-help" />
          ) : null
        }
        footer={footer}
        testID={`beat-${beat}`}
      >
        <Middle onRoom={setRoom} />
        {beat === 'meet' || beat === 'answer' ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={go}
            accessibilityRole="button"
            accessibilityLabel={t('common.button.next')}
            testID="encounter-on"
          />
        ) : null}
        {open ? (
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
        {beat === 'game' && runs ? (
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
        {beat === 'colours' && scene.friend ? (
          <Colours species={species} friend={scene.friend} creature={e.id} music={tune ?? null} cue={cue} onEnd={go} />
        ) : null}
      </OnStage>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  // as wide as somebody, so that the hint beside it has its own place
  friend: { position: 'absolute', top: 0, bottom: 0, alignSelf: 'center', width: '50%', maxWidth: 300 },
});
