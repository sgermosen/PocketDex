import type { GameErrorCode, Grant } from '@game/core';
import { BALANCE, dayKey, isForgotten, isFree } from '@game/core';
import type { Neighbour, WellPlace } from '@game/globe';
import type { MusicId } from '@game/sound-factory/ids';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { StageTap } from '../../contracts/stage.ts';
import { SunsetWash } from '../../fx/index.ts';
import { nav, useAwake, useInFront, useLeaveGuard, useMusic } from '../../nav/index.ts';
import { services } from '../../services/index.ts';
import { OnStage, RoomSigns, useRealRoom, useStageApi } from '../../stage/index.ts';
import { useSleepyBattery } from '../../state/battery.ts';
import { useGame, useSession, useWorld } from '../../state/index.ts';
import { ask, Button, SPACE, Speaker, useCrowded, useRoom, useText, useTheme, Words } from '../../ui/index.ts';
import type { Close } from './around.ts';
import { aroundOf, focusOf, wander } from './around.ts';
import { Asleep, Sunset, useEclipse, useWhyNot } from './Edges.tsx';
import { FurtherOn } from './FurtherOn.tsx';
import { duskOf, isCutOff, momentOf, troubleOf } from './now.ts';
import { OutingRibbon } from './OutingRibbon.tsx';
import { Found, Nobody, Other, Somebody, WellLine } from './Panel.tsx';
import { Side, TableButton } from './Side.tsx';
import { useShort } from './short.ts';
import { TooFast, TroubleLine, TroubleNote, WaysOut } from './Trouble.tsx';
import { useDuskNote } from './use-dusk-note.ts';
import { useSensors, useWay } from './use-sensors.ts';
import { useBatteryNote } from './use-sleepy-battery.ts';
import { useWalkSound } from './use-walk-sound.ts';
import { WAY_ICONS } from './WaysSheet.tsx';

/** Wick explains the map until the family has walked this far for the first time. */
const FIRST_M = 30;
const MAP_TIP = 'tip:map';
/** Long enough to read one sentence. */
const SAID_MS = 5_000;
/** The words about the evening and about the battery: long enough to show them to a grown-up. */
const NOTE_MS = 12_000;
/** On a lower screen the round buttons make room for a long sentence: such a note over somebody close by, or that the day is over. */
const LOW = 620;

/** The neighbourhood as a snow globe: the screen that is open while people really walk. It says one thing at a time. */
export function GlobeScreen() {
  const t = useText();
  const { leftHanded } = useTheme();
  const inFront = useInFront();
  const low = useWindowDimensions().height < LOW;
  const crowded = useCrowded();
  /** Large letters on a low screen: there is room for one sentence and one button. */
  const tight = crowded && low;
  const short = useShort();
  const eclipse = useEclipse();
  const stage = useStageApi();
  const player = useGame((g) => g.player);
  const content = useGame((g) => g.content);
  const run = useGame((g) => g.run);
  const { outing } = player;

  const moment = momentOf(outing);
  // the kitchen table is at home: only before a walk, and not when it is time to sleep
  const maySetOut = useWhyNot() === null;
  const table = useRealRoom(moment === 'asleep' && maySetOut ? { mode: 'tabletop' } : null);
  const onTable = table.can ? () => void table.enter() : undefined;
  useLeaveGuard(
    table.open
      ? () => {
          table.leave();
          return false;
        }
      : null,
  );
  const { mode, modes, choose } = useWay();
  useSensors(outing !== null, mode);
  const sleepyBattery = useSleepyBattery();
  // while they walk nobody touches the phone, and in the dark some phones stop counting steps. What is left for calling matters more.
  // And everybody bends over the globe on the table: nobody touches the phone there either
  useAwake((outing !== null && !sleepyBattery) || table.open);
  // the shelf slides away then, and the button takes its place, far from the globe
  const shelf = Math.max(0, useRoom().bottom - useSafeAreaInsets().bottom);

  const near = useWorld((w) => w.near);
  const wells = useWorld((w) => w.wells);
  const pos = useWorld((w) => w.pos);
  const calm = useWorld((w) => w.calm);
  const tooFast = useWorld((w) => w.tooFast);
  const outside = useWorld((w) => w.outside);
  const sensors = useWorld((w) => w.sensors);
  const askable = useWorld((w) => w.askable);
  const attribution = useWorld((w) => w.map?.attribution);

  /** Touched on the map. */
  const [chosen, setChosen] = useState<string | null>(null);
  /** Whoever was called just now is the newest wish: what was touched before is forgotten. */
  const visitor = player.personal.findLast(({ atHome }) => atHome)?.id;
  useEffect(() => {
    if (visitor) setChosen(null);
  }, [visitor]);
  const visitorsWait = useGame(
    ({ wouldRefuse }) =>
      visitor !== undefined &&
      wouldRefuse({ type: 'purify.start', from: { kind: 'personal', id: visitor }, mode }) === 'strollCap',
  );
  /** What a button has answered. It stays for a moment. */
  const [said, setSaid] = useState<{ no: GameErrorCode; to: string } | { found: Grant[] } | null>(null);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => {
      setSaid(null);
      // a few steps bring the Light, and then it is still this one whom they want to greet. Whoever has said no for another reason is over
      if ('no' in said && said.no !== 'notEnoughLight') setChosen((now) => (now === said.to ? null : now));
    }, SAID_MS);
    return () => clearTimeout(timer);
  }, [said]);

  const around = useMemo(
    () => aroundOf({ near, wells, pos }, chosen, visitorsWait),
    [near, wells, pos, chosen, visitorsWait],
  );
  const { creature, well } = around;
  const focus = focusOf(around, chosen);
  const evening = useDuskNote(outing, mode);
  const expired = useSession((s) => s.problem === 'expired');
  const cutOff = isCutOff(expired, player.seeds, dayKey({ now: services.clock.now(), tz: services.clock.tz() }));
  const forCalling = useBatteryNote(sleepyBattery, outing);
  const trouble =
    moment === 'asleep'
      ? null
      : troubleOf({ tooFast, battery: forCalling.waits, sensors, outside, dusk: evening.waits, cutOff });
  // the time runs only while people see it, not behind another screen or a more important word
  const saysDusk = inFront && moment === 'walking' && trouble === 'dusk';
  const { said: duskSaid } = evening;
  useEffect(() => {
    if (!saysDusk) return;
    const timer = setTimeout(duskSaid, NOTE_MS);
    return () => clearTimeout(timer);
  }, [saysDusk, duskSaid]);
  const saysBattery = inFront && moment === 'walking' && trouble === 'battery';
  const { said: batterySaid } = forCalling;
  useEffect(() => {
    if (!saysBattery) return;
    const timer = setTimeout(batterySaid, NOTE_MS);
    return () => clearTimeout(timer);
  }, [saysBattery, batterySaid]);
  // plugged in while it was being said: a loose cable shall not bring it back again and again
  const saidBattery = useRef(false);
  useEffect(() => {
    if (saidBattery.current && !sleepyBattery) batterySaid();
    saidBattery.current = saysBattery;
  }, [saysBattery, sleepyBattery, batterySaid]);
  /** The thread can wait as long as there is something to do: on a small phone it would push that button off the screen. */
  const canDo =
    creature?.reach || (well?.reach && well.item.restsUntil === undefined) || (mode === 'stroll' && focus !== null);
  const hushed = trouble === 'thread' && canDo;
  /** Nobody can walk like this: the panel offers a way out. */
  const stuck = trouble === 'denied' || trouble === 'noMap' || trouble === 'asking';
  const species = creature ? content.speciesById.get(creature.item.spawn.speciesId) : undefined;

  useMusic(player.realm as MusicId, moment === 'walking' && creature?.reach ? 1 : 0);

  // one rule for all ways into a meeting, also after the phone was closed in the middle of it. After hours in a pocket the rules first
  // have to find out whether this walk goes on: until then nothing would count that is touched there
  const meeting = player.encounter !== null && !isForgotten(outing, services.clock.now()) && nav.has('encounter');
  useEffect(() => {
    if (inFront && meeting) nav.push('encounter');
  }, [inFront, meeting]);
  useWalkSound(inFront && !meeting && !tooFast);

  const explains = moment === 'walking' && !player.flags[MAP_TIP];
  const enough = (outing?.meters ?? 0) >= FIRST_M;
  useEffect(() => {
    if (explains && enough) run({ type: 'flag', key: MAP_TIP, value: 1 });
  }, [explains, enough, run]);

  const hello = ({ item, reach }: Close<Neighbour>): void => {
    setChosen(item.key);
    if (!reach || !useWorld.getState().calm) return;
    const met = run({ type: 'purify.start', from: item.from, mode });
    if (!met.ok) setSaid({ no: met.error, to: item.key });
  };
  const open = ({ item, reach }: Close<WellPlace>): void => {
    setChosen(item.key);
    if (!reach || item.restsUntil !== undefined) return;
    const opened = run({ type: 'well.open', at: item.at });
    if (!opened.ok) return setSaid({ no: opened.error, to: item.key });
    setSaid({ found: opened.events.find((event) => event.type === 'well')?.grants ?? [] });
    setChosen(null);
  };
  const goHome = async (): Promise<void> => {
    const yes = { label: t('common.button.home'), icon: 'home' } as const;
    if (await ask({ title: t('home.walk.goHome'), icon: 'campfire', yes, no: true })) nav.push('campfire');
  };

  const touched = (tap: StageTap): void => {
    if (!inFront) return;
    if (tap.on === 'gate') return nav.has('saga') ? nav.reset('saga') : undefined;
    if (moment === 'asleep') return;
    if (tap.on === 'home') return void goHome();
    if (tap.on === 'keeper') return nav.push('ways');
    if (tap.on === 'ground') return mode === 'stroll' ? useWorld.getState().strollTo(tap.pos) : undefined;
    if (tap.on === 'well') {
      const it = aroundOf({ near: [], wells, pos }, tap.key).well;
      return it?.item.key === tap.key ? open(it) : undefined;
    }
    if (tap.on !== 'creature') return;
    // the buddy walks along
    if (player.creatures[tap.key]) return nav.has('creature') ? nav.push('creature', { uid: tap.key }) : undefined;
    const it = aroundOf({ near, wells: [], pos }, tap.key).creature;
    if (it?.item.key === tap.key) hello(it);
  };
  const latest = useRef(touched);
  latest.current = touched;
  useEffect(() => stage.onTap((tap) => latest.current(tap)), [stage]);

  const trail = [...player.trails].sort((a, b) => a.metersLeft - b.metersLeft)[0];
  const no = said && 'no' in said ? said.no : null;
  const goTo = (label: string, to: () => void): React.ReactNode =>
    mode === 'stroll' ? <Button label={label} icon="walk" size="big" wide onPress={to} testID="go-there" /> : null;

  /** The first sentence of the first walk is about safety, and in large letters it needs the row of the round buttons. */
  const saysTip =
    explains && !(tight && (saysBattery || saysDusk)) && !(focus === 'creature' && creature?.reach) && !stuck;
  let panel: React.ReactNode = null;
  let footer: React.ReactNode = null;
  if (table.open)
    footer = (
      // as high as the shelf at least: with less in it nothing would be left to sink, and the button would jump when Wick stops talking
      <View style={[styles.signs, { minHeight: shelf, marginBottom: -shelf }]}>
        <RoomSigns room={table} />
      </View>
    );
  else if (moment === 'asleep')
    // before they put on their shoes, not half an hour later
    footer = (
      <Asleep
        tight={tight}
        first={cutOff ? <TroubleNote trouble="thread" mode={mode} onPress={() => nav.reset('family')} /> : null}
      />
    );
  else if (trouble === 'tooFast') footer = <TooFast />;
  else if (moment === 'sunset') footer = <Sunset extended={outing?.extended ?? false} tight={tight} />;
  else if (said && 'found' in said) panel = <Found grants={said.found} />;
  else if (trouble && stuck) {
    panel = <TroubleLine trouble={trouble} mode={mode} />;
    footer = <WaysOut trouble={trouble} mode={mode} askable={askable} modes={modes} onMode={choose} />;
  } else if (saysTip) footer = <Speaker who="wick" face="happy" text={t('home.tip')} />;
  else if (focus === 'creature' && creature && species) {
    const { spawn } = creature.item;
    const free = 'kind' in spawn && isFree(spawn.kind);
    const alsoWell = well?.reach && well.item.restsUntil === undefined ? well : null;
    panel = (
      <Somebody
        species={species}
        close={creature}
        calm={calm}
        no={no}
        other={alsoWell ? <Other icon="stage-well" label={t('home.well.open')} onPress={() => open(alsoWell)} /> : null}
      />
    );
    footer = creature.reach ? (
      <Button
        label={t('home.near.hello')}
        icon="emote-hi"
        size="big"
        wide
        disabled={!calm}
        {...(free ? {} : { price: { text: t.number(BALANCE.light.cost[species.rarity]), icon: 'light' as const } })}
        onPress={() => hello(creature)}
        testID="say-hello"
      />
    ) : (
      goTo(t('home.near.goThere'), () => useWorld.getState().strollTo(creature.item.pos))
    );
  } else if (focus === 'well' && well) {
    const also = creature?.reach ? creature : null;
    panel = (
      <WellLine
        close={well}
        no={no}
        other={
          also ? (
            <Other icon="emote-hi" label={t('home.near.hello')} disabled={!calm} onPress={() => hello(also)} />
          ) : null
        }
      />
    );
    if (!well.reach) footer = goTo(t('home.near.goThere'), () => useWorld.getState().strollTo(well.item.pos));
    else if (well.item.restsUntil === undefined)
      footer = (
        <Button
          label={t('home.well.open')}
          icon="stage-well"
          size="big"
          wide
          onPress={() => open(well)}
          testID="open-well"
        />
      );
  } else {
    // the thread says already why nobody is here
    panel = trouble === 'thread' ? null : <Nobody />;
    footer = goTo(t('home.near.wander'), () => {
      const { headingDeg, map, strollTo } = useWorld.getState();
      strollTo(wander(pos, headingDeg, map?.radiusM ?? BALANCE.reach.defaultGlobeM));
    });
  }

  // the note is read first, and "Say hello" says by itself that somebody is there. What a button has answered comes before both
  const noted = trouble !== null && moment === 'walking' && !stuck && !hushed && !(tight && said);
  if (tight && noted && (saysBattery || saysDusk || footer)) panel = null;

  return (
    <View style={styles.screen} pointerEvents="box-none">
      {outing ? <SunsetWash amount={duskOf(outing)} /> : null}
      {trouble === 'tooFast' ? (
        <Animated.View style={[StyleSheet.absoluteFill, styles.veil]} entering={FadeIn.duration(400)} />
      ) : null}
      <OnStage
        spoken={t('shell.tabs.globe')}
        scene={{
          kind: 'globe',
          view: moment === 'asleep' ? 'overview' : 'follow',
          ...(creature?.reach && moment === 'walking' ? { lookAt: creature.item.key } : {}),
        }}
        under={
          // the metres are told again at the campfire, the words about the sun are not
          table.open || (tight && eclipse && moment === 'sunset') ? null : outing ? (
            <>
              <OutingRibbon
                outing={outing}
                live={mode === 'gps' && sensors === 'ok'}
                // the sentence first, then only its picture
                sleepyBattery={sleepyBattery && !(forCalling.waits && moment === 'walking')}
                onHome={goHome}
              />
              {moment !== 'walking' || stuck || trouble === 'tooFast' ? null : noted ? (
                <TroubleNote
                  trouble={trouble}
                  mode={mode}
                  {...(trouble === 'thread' ? { onPress: () => nav.reset('family') } : {})}
                />
              ) : trail ? (
                <FurtherOn trail={trail} />
              ) : null}
            </>
          ) : null
        }
        side={
          trouble === 'tooFast' ||
          table.open ||
          (short && saysTip) ||
          (low && (saysDusk || saysBattery || moment === 'sunset')) ? null : (
            <Side moment={moment} way={WAY_ICONS[mode]} onTable={low ? undefined : onTable} />
          )
        }
        panel={panel}
        footer={footer}
        testID="globe"
      >
        {/* on a low screen a third button would lie on the globe and on the names of those who made the map */}
        {low && onTable && !table.open && trouble !== 'tooFast' ? (
          <View style={[styles.table, leftHanded ? styles.tableRight : styles.tableLeft]}>
            <TableButton onPress={onTable} />
          </View>
        ) : null}
        {/* while the globe sleeps its glass holds an invented little world, and no street of that map can be seen */}
        {attribution && trouble !== 'tooFast' && (moment !== 'asleep' || table.open) ? (
          <Words
            kind="label"
            color="#ffffff"
            style={[styles.credit, leftHanded ? styles.creditRight : styles.creditLeft]}
            onPress={() => (nav.has('credits') ? nav.push('credits') : undefined)}
          >
            {attribution}
          </Words>
        ) : null}
      </OnStage>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  veil: { backgroundColor: 'rgba(24,18,48,0.62)' },
  credit: {
    maxWidth: '94%',
    position: 'absolute',
    bottom: 2,
    fontSize: 12,
    lineHeight: 16,
    opacity: 0.9,
    textShadowColor: 'rgba(20,14,40,0.9)',
    textShadowRadius: 4,
  },
  table: { position: 'absolute', top: 0 },
  tableLeft: { left: SPACE.normal },
  tableRight: { right: SPACE.normal },
  signs: { justifyContent: 'flex-end' },
  creditLeft: { left: SPACE.small },
  creditRight: { right: SPACE.small },
});
