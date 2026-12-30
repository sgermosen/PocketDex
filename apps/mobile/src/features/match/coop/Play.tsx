import type { GameContent, PartyMember } from '@game/core';
import { autoAction, BALANCE, legalActions } from '@game/core';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StageCue, StageScene } from '../../../contracts/stage.ts';
import { nav, useInFront, useMusic } from '../../../nav/index.ts';
import { services } from '../../../services/index.ts';
import { useStage, useStageApi, useStageMissing } from '../../../stage/index.ts';
import { useGame, useWorld } from '../../../state/index.ts';
import { Button, Card, Icon, READING_WIDTH, SPACE, say, useText, useTheme, Words } from '../../../ui/index.ts';
import { useNotesBelow } from '../../../ui/shell/toasts.ts';
import type { Beat, View as Sight } from '../beats.ts';
import { Duo } from '../Duo.tsx';
import { measuresOf } from '../measures.ts';
import { belowOf, PlayTable, plateOf } from '../PlayTable.tsx';
import type { Friend } from '../people.ts';
import { friendOf, guestOnStage } from '../people.ts';
import type { Move } from '../solo.ts';
import { useDuo } from '../use-duo.ts';
import { tellListener, useAloud, useForeground, useHint, useSteady } from '../use-ease.ts';
import { heardOf, wordsOf } from '../words.ts';
import type { Sent } from './Bubble.tsx';
import { Bubble } from './Bubble.tsx';
import { EmoteButton, EmoteGrid, EmoteTray, useSending } from './EmoteTray.tsx';
import { Others } from './Others.tsx';
import { beside, onRugs } from './people.ts';
import type { CheerOffOf, Line } from './room.ts';
import type { Truth } from './use-match.ts';
import { useMatch } from './use-match.ts';

/** Remembers that this family has seen how a ring closes. The same one as alone. */
const RING_TIP = 'tip:match.ring';
/** So wide a phone is that six pictures lie side by side. */
const SIX = 400;

/** Who sits where when the last beat is over: the last card lies in front of them. */
export interface Smiles {
  scene: StageScene;
  team: readonly Friend[];
  guests: ReadonlyArray<Friend['species']>;
  view: Sight;
}

export interface PlayProps {
  start: Truth;
  stage: CheerOffOf;
  content: GameContent;
  /** Everybody else who still sits here. */
  others: readonly PartyMember[];
  me: string | null;
  emotes: Readonly<Record<string, Sent>>;
  line: Line;
  /** The question whether to leave is open. */
  asking: boolean;
  /** The last beat has been seen. */
  onOver(won: boolean, smiles: Smiles): void;
}

/** Two rugs, the own toys, and everybody else beside: all of them cheer at the same moment, and nobody waits for a turn. */
export function Play({ start, stage: here, content, others, me, emotes, line, asking, onOver }: PlayProps) {
  const t = useText();
  const { readAloud, language } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { realm, match: def } = here;
  const { helper } = useGame((g) => g.player.profile);
  const creatures = useGame((g) => g.player.creatures);
  const [teaches, setTeaches] = useState(() => !useGame.getState().player.flags[RING_TIP]);
  const steady = useSteady();
  const walks = useWorld((w) => !w.calm);
  const inFront = useInFront();
  const app = useForeground();
  const runs = inFront && app && !asking && line === 'open';

  const stage = useStageApi();
  const missing = useStageMissing();
  const duo = useDuo();
  const cue = (one: StageCue): void => (missing ? duo.play(one) : stage.cue(one));
  const names = useRef<Friend[]>([]);
  const tell = ({ cue: cues, sound, touch, words, ear }: Beat): void => {
    for (const one of cues ? [cues].flat() : []) cue(one);
    if (sound) services.audio.play(sound);
    if (touch) services.haptics.play(touch);
    if (words) {
      const { text } = wordsOf(words, t, names.current, content);
      tellListener(text);
      if (readAloud) say({ text, language });
    }
    if (ear) tellListener(heardOf(ear, t, names.current, content));
  };
  const { truth, view, words, plays, sooner, act, asks, moved, hops } = useMatch(start, cue, tell, runs);
  const { match, lane: own } = truth;
  const lane = match.lanes[own]!;
  const running = match.status === 'running';

  const team = useMemo(() => {
    const player = { ...useGame.getState().player, creatures };
    // whoever has moved away since the beginning still cheers to the end, under the name of its kind
    return lane.team.flatMap(({ key, speciesId, level }): Friend[] => {
      const species = content.speciesById.get(speciesId);
      const stranger: Friend[] = species
        ? [{ uid: key, species, name: species.name, level, prismatic: false, size: 'normal' }]
        : [];
      const known = friendOf(key, player, content);
      return known ? [known] : stranger;
    });
  }, [lane.team, creatures, content]);
  names.current = team;
  const guests = useMemo(
    () => def.foes.flatMap(({ speciesId }) => content.speciesById.get(speciesId) ?? []),
    [def, content],
  );
  const sitting = new Set(others.map(({ playerId }) => playerId));
  const crowd = beside(match, own, content).filter(({ playerId }) => sitting.has(playerId));

  useMusic(def.guardian ? 'guardian' : 'cheer-off');

  const [turns, setTurns] = useState(0);
  const onMove = (move: Move): void => {
    if (asks || line !== 'open') return;
    setTurns(turns + 1);
    if (teaches && !steady && 'timing' in move) {
      setTeaches(false);
      useGame.getState().run({ type: 'flag', key: RING_TIP, value: 1 });
    }
    act(move);
  };
  const rests = lane.phase === 'out' && running && !plays;
  const waits = plays || asks || !running || line !== 'open';
  const hinted = useHint(turns, !waits && !walks && runs, helper === 'little');
  const hint = hinted ? autoAction(match, own) : null;

  const { low, row } = measuresOf(height);
  const [top, setTop] = useState(0);
  const [under, setUnder] = useState(0);
  const { rests: sendingRests, send } = useSending();
  const [pictures, setPictures] = useState(false);
  const face = low ? 32 : 44;
  // on a low phone the pictures lie over the toys, and a wind does not wait for them
  const guards = lane.phase === 'guard' && !waits;
  useEffect(() => {
    if (low && guards) setPictures(false);
  }, [low, guards]);
  const instead = line === 'away' || rests;
  const below = instead && under ? under : belowOf(insets.bottom) + row + plateOf(low) + SPACE.small;
  // the faces of the others hang below the plate of the guest
  const crown = insets.top + SPACE.small + (low ? 60 : 68);
  const free = Math.max(top, others.length ? crown + face + SPACE.small : 0);
  useNotesBelow(Math.max(0, free - insets.top));

  const active = team[view.active];
  const friends = crowd.map(({ friend }) => friend);
  const naps = [...view.resting, ...crowd.filter((one) => one.rests).map(({ friend }) => friend.uid)];
  const guest = guests[view.foe];
  const scene: StageScene = {
    kind: 'match',
    realm: realm.id,
    own: onRugs(active, crowd),
    ownActive: 0,
    foe: guest ? guestOnStage(view.foe, guest.id) : null,
    resting: naps,
  };
  useStage(scene, { covers: { top: free, bottom: below } });
  const rugs = active ? [active, ...friends] : friends;
  const seen = { ...view, active: 0, resting: naps };

  const over = !running && !plays;
  const won = match.status === 'won';
  const latest = useRef((): void => {});
  latest.current = () => onOver(won, { scene, team: rugs, guests, view: seen });
  useEffect(() => {
    if (over) latest.current();
  }, [over]);

  const looking = line === 'looking' ? { text: t('together.line.looking'), icon: 'wick' as const } : null;
  useAloud(looking?.text ?? null);
  const says = looking ?? (words ? wordsOf(words, t, team, content) : null);
  const panel =
    line === 'away' ? (
      <Away onHome={() => nav.reset('globe')} />
    ) : rests ? (
      <Rest wide={width >= SIX} rests={sendingRests} onSend={send} />
    ) : null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" testID="coop-play">
      {missing ? <Duo team={rugs} guests={guests} view={seen} moves={duo} top={free} bottom={height - below} /> : null}
      <PlayTable
        view={view}
        lane={lane}
        legal={legalActions(match, own)}
        guests={guests}
        team={team}
        says={says}
        waits={waits}
        on={runs}
        walks={walks}
        steady={steady}
        tolerance={BALANCE.purify.helper[helper].tolerance}
        hint={hint}
        teaches={teaches}
        moved={moved}
        onMove={onMove}
        onSooner={sooner}
        onBack={nav.back}
        onTop={setTop}
        {...(panel
          ? {
              instead: (
                <Animated.View
                  entering={FadeInDown.duration(260)}
                  style={[styles.instead, { bottom: belowOf(insets.bottom) }]}
                  onLayout={({ nativeEvent }) =>
                    setUnder(nativeEvent.layout.height + belowOf(insets.bottom) + SPACE.small)
                  }
                >
                  {panel}
                </Animated.View>
              ),
            }
          : {})}
      />
      <View style={[styles.crown, { top: crown }]} pointerEvents="box-none">
        <Others people={others} size={face} hops={hops} emotes={emotes} />
      </View>
      {instead ? null : (
        <View style={[styles.mine, { bottom: below + 48 }]} pointerEvents="box-none">
          <Bubble sent={me ? emotes[me] : undefined} size={56} style={styles.own} />
          <EmoteButton open={pictures} rests={sendingRests} onPress={() => setPictures(!pictures)} />
        </View>
      )}
      {pictures && !instead ? (
        <View
          style={[styles.tray, { bottom: low ? belowOf(insets.bottom) : below + 48 + 64 }]}
          pointerEvents="box-none"
        >
          <EmoteTray
            onSend={(id) => {
              setPictures(false);
              send(id);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

/** The own friends sit and rest. The table goes on, and now this player is the one who cheers everybody on. */
function Rest({
  wide,
  rests,
  onSend,
}: { wide: boolean } & Pick<React.ComponentProps<typeof EmoteGrid>, 'rests' | 'onSend'>) {
  const t = useText();
  const text = t('together.play.rest');
  useAloud(text);
  return (
    <Card style={styles.panel} testID="coop-rest">
      <Words kind="strong" align="center" accessibilityLiveRegion="polite">
        {text}
      </Words>
      <EmoteGrid rests={rests} wide={wide} onSend={onSend} />
    </Card>
  );
}

/** The line is gone for longer. The chair stays free, and there is one way out. */
function Away({ onHome }: { onHome(): void }) {
  const t = useText();
  const text = t('together.line.away');
  useAloud(text);
  return (
    <Card style={styles.panel} testID="coop-away">
      <Animated.View entering={FadeIn.duration(300)} style={styles.asleep}>
        <Icon name="postman" size={72} />
        <View style={styles.words}>
          <Words kind="strong" accessibilityLiveRegion="polite">
            {text}
          </Words>
        </View>
      </Animated.View>
      <Button label={t('together.line.home')} icon="home" size="big" wide onPress={onHome} testID="coop-home" />
    </Card>
  );
}

const styles = StyleSheet.create({
  instead: {
    position: 'absolute',
    alignSelf: 'center',
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
    zIndex: 4,
  },
  panel: { gap: SPACE.medium, padding: SPACE.medium },
  asleep: { flexDirection: 'row', alignItems: 'center', gap: SPACE.medium },
  words: { flex: 1 },
  crown: {
    position: 'absolute',
    alignSelf: 'center',
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
    alignItems: 'flex-start',
    zIndex: 5,
  },
  mine: {
    position: 'absolute',
    alignSelf: 'center',
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
    alignItems: 'flex-end',
    zIndex: 5,
  },
  own: { position: 'absolute', right: SPACE.normal, bottom: 68 },
  tray: {
    position: 'absolute',
    alignSelf: 'center',
    width: '100%',
    maxWidth: READING_WIDTH,
    paddingHorizontal: SPACE.normal,
    alignItems: 'flex-end',
    zIndex: 7,
  },
});
