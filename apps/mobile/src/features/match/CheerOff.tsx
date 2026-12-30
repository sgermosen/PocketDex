import type { MatchDef, RealmDef, StageDef } from '@game/core';
import { autoAction, BALANCE, legalActions, suggestTeam } from '@game/core';
import type { MusicId } from '@game/sound-factory/ids';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StageCue, StageScene } from '../../contracts/stage.ts';
import { nav, useAwake, useInFront, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { useStage, useStageApi, useStageMissing } from '../../stage/index.ts';
import { useGame, useWorld } from '../../state/index.ts';
import { feel, READING_WIDTH, SPACE, say, toast, useText, useTheme } from '../../ui/index.ts';
import { useNotesBelow } from '../../ui/shell/toasts.ts';
import type { Beat } from './beats.ts';
import { beatsOf, NOBODY_YET, viewOf } from './beats.ts';
import { Chairs } from './Chairs.tsx';
import { Duo } from './Duo.tsx';
import type { Outcome } from './EndCard.tsx';
import { EndCard } from './EndCard.tsx';
import { measuresOf } from './measures.ts';
import { heartsNow, outcomeOf, spoken } from './outcome.ts';
import { belowOf, PlayTable, plateOf } from './PlayTable.tsx';
import type { Friend } from './people.ts';
import { friendsOf, guestOnStage, onStage } from './people.ts';
import { heardOf, wordsOf } from './SayLine.tsx';
import type { Move, Solo } from './solo.ts';
import { begin, move, report, sitDown } from './solo.ts';
import { useAsking } from './use-asking.ts';
import { useDuo } from './use-duo.ts';
import { tellListener, useForeground, useHint, useSteady } from './use-ease.ts';
import { useShow } from './use-show.ts';

/** Remembers that this family has seen how a ring closes. */
const RING_TIP = 'tip:match.ring';
/** The first guest comes in before anybody has to do something. */
const HELLO_MS = 1_500;
/** Alone there is only one side of the table. */
const LANE = 0;

interface Round {
  team: Friend[];
  /** Hearts at the beginning, 2.4 = two and a bit. */
  hearts: number[];
}

/** Chairs, then the two rugs, then everybody sits. */
export function CheerOff({ realm, def, match }: { realm: RealmDef; def: StageDef; match: MatchDef }) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const content = useGame((g) => g.content);
  const album = useGame((g) => g.player.album);
  const { helper } = useGame((g) => g.player.profile);
  const [teaches, setTeaches] = useState(() => !useGame.getState().player.flags[RING_TIP]);
  const guests = useMemo(
    () => match.foes.flatMap(({ speciesId }) => content.speciesById.get(speciesId) ?? []),
    [match, content],
  );

  const [solo, setSolo] = useState<Solo | null>(null);
  /** The rules are ahead of the picture, and a finger can be quicker than both. */
  const now = useRef<Solo | null>(null);
  /** Who has cheered for whom already: from the second time on the cheer is praised, and not once more the soft spot. */
  const knows = useRef(new Set<string>());
  const [round, setRound] = useState<Round>({ team: [], hearts: [] });
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /** The rules did not want it, for example because the same player has finished it on another phone. */
  const [gone, setGone] = useState(false);
  const [chosen, setChosen] = useState(() => {
    const { player } = useGame.getState();
    return friendsOf(player.team, player, content).map(({ uid }) => uid);
  });

  const stage = useStageApi();
  const missing = useStageMissing();
  const duo = useDuo();
  const cue = (one: StageCue): void => (missing ? duo.play(one) : stage.cue(one));
  const tell = ({ cue: cues, sound, touch, words, ear }: Beat): void => {
    for (const one of cues ? [cues].flat() : []) cue(one);
    if (sound) services.audio.play(sound);
    if (touch) services.haptics.play(touch);
    if (words) {
      const { text } = wordsOf(words, t, round.team, content);
      tellListener(text);
      if (readAloud) say({ text, language });
    }
    if (ear) tellListener(heardOf(ear, t, round.team, content));
  };

  const running = solo?.match.status === 'running';
  const asking = useAsking(running);
  const inFront = useInFront();
  const here = useForeground();
  const runs = inFront && here && !asking;
  const { view, words, plays, play, reset, sooner } = useShow(() => NOBODY_YET, tell, runs);
  const ended = outcome !== null && !plays;
  const playing = solo !== null && !ended;
  const walks = useWorld((w) => !w.calm);
  const steady = useSteady();
  const hinted = useHint(solo?.moves.length ?? 0, !!running && !plays && !walks && runs, helper === 'little');

  useAwake(playing);
  useMusic(playing ? (match.guardian ? 'guardian' : 'cheer-off') : (realm.theme.music as MusicId));

  const start = (): void => {
    // two quick touches are one start
    if (now.current) return;
    const game = useGame.getState();
    if (chosen.join() !== game.player.team.join()) {
      const result = game.run({ type: 'creature.team', uids: chosen });
      if (!result.ok) return refused(t(`common.error.${result.error}`));
    }
    const { player } = useGame.getState();
    const next = begin(player, def, content);
    if (!next) return;
    now.current = next;
    knows.current.clear();
    setSolo(next);
    setOutcome(null);
    setRound({
      team: friendsOf(player.team, player, content),
      hearts: player.team.map((uid) => heartsNow(player, uid)),
    });
    const first = viewOf(next.match, LANE);
    reset(first);
    play([{ ms: HELLO_MS, view: first, words: { say: 'comes', species: next.match.foes[0]!.speciesId } }]);
  };

  const act = (one: Move): void => {
    const before = now.current;
    const step = before && move(before, one);
    if (!step) return;
    now.current = step.solo;
    setSolo(step.solo);
    if (teaches && !steady && 'timing' in one) {
      setTeaches(false);
      useGame.getState().run({ type: 'flag', key: RING_TIP, value: 1 });
    }
    const { match: after } = step.solo;
    const pair = `${before.match.foe}:${before.match.lanes[LANE]!.active}`;
    const known = knows.current.has(pair);
    if (one.do === 'cheer' || one.do === 'special') knows.current.add(pair);
    play(beatsOf(before.match, step.events, after, LANE, (id) => content.speciesById.get(id)?.trick.id, known));
    if (after.status === 'running') return;
    // at once: whoever closes the app during the last cheer has won all the same
    const result = useGame.getState().run(report(step.solo));
    if (!result.ok) {
      refused(t(`common.error.${result.error}`));
      setGone(true);
      return;
    }
    const { player } = useGame.getState();
    setOutcome(outcomeOf(result.events, player, def, round, content));
  };

  const again = (): void => {
    const { player } = useGame.getState();
    const { helper: friend } = outcome ?? {};
    const team = friendsOf(player.team, player, content).map(({ uid }) => uid);
    setChosen(friend ? sitDown(team, friend.uid, suggestTeam(player, match, content)) : team);
    now.current = null;
    setSolo(null);
    setOutcome(null);
    reset(NOBODY_YET);
  };
  // only now: a moment ago the screen would still have asked "Stop cheering?"
  useEffect(() => {
    if (gone) nav.back();
  }, [gone]);

  const { low, row } = measuresOf(height);
  const [top, setTop] = useState(0);
  const [end, setEnd] = useState(0);
  const below = belowOf(insets.bottom) + row + plateOf(low) + SPACE.small;
  const covers = playing ? { top, bottom: below } : ended ? { top: insets.top, bottom: end } : {};
  useNotesBelow(playing ? Math.max(0, top - insets.top) : null);
  // with the names of today: somebody may change the language in the middle of it
  const team = solo
    ? friendsOf(
        round.team.map(({ uid }) => uid),
        useGame.getState().player,
        content,
      )
    : [];
  const scene = ((): StageScene | null => {
    const preview = friendsOf(chosen, useGame.getState().player, content);
    const own = (solo ? team : preview).map(onStage);
    const guest = guests[view.foe];
    return {
      kind: 'match',
      realm: realm.id,
      own,
      ownActive: Math.min(view.active, Math.max(0, own.length - 1)),
      foe: guest ? guestOnStage(view.foe, guest.id) : null,
      resting: view.resting,
    };
  })();
  useStage(scene, { covers });
  const met = useCallback((id: string): boolean => !!album[id]?.purified, [album]);

  if (!solo)
    return (
      <Chairs
        match={match}
        guests={guests}
        chosen={chosen}
        walks={walks}
        onChoose={setChosen}
        onStart={start}
        content={content}
      />
    );
  const says = words && !ended ? wordsOf(words, t, team, content) : null;
  return (
    <View style={styles.screen} pointerEvents="box-none">
      {missing ? (
        <Duo
          team={team}
          guests={guests}
          view={view}
          moves={duo}
          top={ended ? insets.top + SPACE.normal : top}
          bottom={height - (ended ? end : below)}
        />
      ) : null}
      {ended ? (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={[
            styles.end,
            { paddingTop: insets.top + SPACE.normal, paddingBottom: insets.bottom + SPACE.normal },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={styles.card}
            onLayout={({ nativeEvent }) => setEnd(nativeEvent.layout.height + insets.bottom + SPACE.normal)}
          >
            <EndCard
              outcome={spoken(outcome, useGame.getState().player, content)}
              content={content}
              met={met}
              low={low}
              onGoOn={nav.back}
              onAgain={again}
            />
          </View>
        </ScrollView>
      ) : (
        <PlayTable
          view={view}
          lane={solo.match.lanes[LANE]!}
          legal={legalActions(solo.match, LANE)}
          guests={guests}
          team={team}
          says={says}
          waits={plays || !running}
          on={runs}
          walks={walks}
          steady={steady}
          tolerance={BALANCE.purify.helper[helper].tolerance}
          hint={hinted ? autoAction(solo.match, LANE) : null}
          teaches={teaches}
          onMove={act}
          onSooner={sooner}
          onBack={nav.back}
          onTop={setTop}
        />
      )}
    </View>
  );
}

function refused(text: string): void {
  feel.softNo();
  toast({ text, key: 'refused' });
}

const styles = StyleSheet.create({
  screen: { ...StyleSheet.absoluteFill },
  end: { flexGrow: 1, justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: SPACE.normal },
  card: { width: '100%', maxWidth: READING_WIDTH },
});
