/** Clearing the Mist: meet, feel, soothe, ribbon. No step depends on luck. */

import { BALANCE } from '../balance.ts';
import { effectOn, multiplierOf, softSpotsFor, softSpotsOf } from '../chart.ts';
import type { Command, CommandOf, GameEvent } from '../commands.ts';
import type { Species } from '../content-types.ts';
import { addCreature, buddyElement, joinLevel, markAlbum } from '../creature.ts';
import type { Engine } from '../engine.ts';
import { masteryLevel } from '../engine.ts';
import { fail, need } from '../errors.ts';
import type { ElementId, MoodId, Ring, SpeciesId, StageId } from '../ids.ts';
import { ELEMENTS, MOODS, WALK_MODES } from '../ids.ts';
import { gradeOf } from '../ribbon.ts';
import { hash32 } from '../rng.ts';
import { isFree, spawnWindow, wildAt, windowEnd, windowStart } from '../spawn.ts';
import type { Encounter, EncounterPhase, SizeClass, SpawnKind } from '../state.ts';
import { dayKey, MINUTE } from '../time.ts';
import { metEnoughAtHome, needOuting, ringOf, SOFA, share } from './guards.ts';
import { putBack } from './trails.ts';

const P = BALANCE.purify;
/** A creature that was on the screen when the half hour ended can still be greeted for this long. */
const GRACE = 2 * MINUTE;
/** Used spawns are remembered longer than anybody can meet them. */
const MEMORY = 5 * MINUTE;
/** The numbers of those who wait on the map lie far above all that are counted. */
const WILD_NUMBERS = 1e15;
/**
 * Phone and server find the same number, whatever each of them has counted meanwhile. It becomes the name of a friend and
 * stays as long as this one does, so nobody may read from it in which half hour and in which cell of the map a child was:
 * it says nothing without the seed of that day, which is deleted. With 51 bits no two friends get the same one.
 */
const wildNumber = (seed: number, slot: number, window: number): number =>
  WILD_NUMBERS + hash32(seed, 'name', slot, window) * 2 ** 19 + (hash32(seed, 'more', slot, window) >>> 13);

/** What the player remembers of somebody who was met on the map, so that nobody is met twice. */
const claimOf = ({ slot, window }: { slot: number; window: number }): [key: string, until: number] => [
  `s:${slot}:${window}`,
  windowEnd(window) + MEMORY,
];
/** Whom this command meets on the map: nobody or one. For a phone whose server has not heard of it yet. */
export const claimsIn = (cmd: Command): Array<ReturnType<typeof claimOf>> =>
  cmd.type === 'purify.start' && cmd.from.kind === 'wild' ? [claimOf(cmd.from)] : [];

interface Met {
  /** See Engine.numberOf(). */
  number: number;
  speciesId: SpeciesId;
  ring: Ring;
  prismatic: boolean;
  size: SizeClass;
  kind: SpawnKind;
  /** Share of the Mist that is still there. */
  mistShare: number;
  free: boolean;
  atHome?: boolean;
  bound?: boolean;
  stageId?: StageId;
}

function meetWild(g: Engine, from: Extract<CommandOf<'purify.start'>['from'], { kind: 'wild' }>): Met {
  const { slot, window } = from;
  const ring = ringOf(from.ring);
  const { now } = g.seen;
  const w = spawnWindow(now);
  const justEnded = window === w - 1 && now - windowStart(w) < GRACE;
  if (window !== w && !justEnded) fail('notFound', 'It has moved on');
  const [claim, until] = claimOf(from);
  if (g.s.claims[claim]) fail('alreadyClaimed', 'You already met this one');
  const spawn = wildAt(g.c, g.s, g.ctx.tz, slot, window, ring);
  need(spawn, 'notFound', 'Nobody is here');
  g.s.claims[claim] = until;
  const { speciesId, prismatic, size } = spawn;
  const seed = g.s.seeds[dayKey({ now: windowStart(window), tz: g.ctx.tz })]!;
  const number = wildNumber(seed, slot, window);
  return { number, speciesId, prismatic, size, ring, kind: 'wild', mistShare: 1, free: false };
}

function meetPersonal(g: Engine, id: string): Met {
  const p = g.s.personal.find((x) => x.id === id);
  need(p, 'notFound', 'It has moved on');
  g.s.personal = g.s.personal.filter((x) => x.id !== id);
  const { speciesId, prismatic, size, ring, kind, stageId, atHome = false, bound = false, mistShare = 1 } = p;
  return {
    number: g.numberOf(id),
    speciesId,
    prismatic,
    size,
    ring,
    kind,
    mistShare,
    free: isFree(kind),
    atHome,
    bound,
    ...(stageId ? { stageId } : {}),
  };
}

function offerCharms(g: Engine, species: Species, count: number, id: string, round: number): ElementId[] {
  const rng = g.rng('charms', `${id}:${round}`);
  const [one, other] = rng.shuffle(softSpotsOf(species.element));
  const all = softSpotsFor(species);
  const rest = rng.shuffle(ELEMENTS.filter((e) => !all.includes(e)));
  // the own soft spot stands in for one of the two, so finding one is as easy as with everybody else
  const own = species.softSpot?.needs;
  const [first, second] = own ? rng.shuffle([own, one!]) : [one, other];
  // one soft spot is always there; explorers see two, and the own one is always among them
  const charms = [first!, ...rest.slice(0, count - 1)];
  if (count > 3) charms[charms.length - 1] = second!;
  return rng.shuffle(charms);
}

export function purifyStart(g: Engine, cmd: CommandOf<'purify.start'>): void {
  const { s } = g;
  if (!WALK_MODES.includes(cmd.mode)) fail('invalid', 'Unknown mode');
  if (!s.safety.modes[cmd.mode]) fail('forbidden', 'This way of moving is switched off');
  needOuting(g);
  // Whoever greets somebody else says goodbye to the first one, who waits right here. A server that could not follow one
  // meeting to its end would otherwise refuse all that come after it
  leaveEncounter(g);

  const met = cmd.from.kind === 'wild' ? meetWild(g, cmd.from) : meetPersonal(g, cmd.from.id);
  const species = g.species(met.speciesId);
  if (!met.free) {
    if (cmd.mode === 'stroll' || met.atHome || s.day.uses[SOFA]) {
      if (metEnoughAtHome(g)) fail('strollCap', 'The rest are waiting outside');
      s.day.strollPurified++;
    }
    const cost = BALANCE.light.cost[species.rarity];
    if (s.light.current < cost) fail('notEnoughLight', 'Your lantern needs more Light');
    g.light(-cost, 'spend');
  }

  const helper = P.helper[s.profile.helper];
  const mistMax = Math.round(P.mist[species.rarity] * helper.mist);
  const id = `e${met.number.toString(36)}`;
  const rng = g.rng('feelings', id);
  const others = rng.shuffle(MOODS.filter((m) => m !== species.mood)).slice(0, P.feelingChoices - 1);
  s.album[species.id] ??= { seen: 0, purified: 0, prismatic: 0 };
  s.album[species.id]!.seen++;
  s.encounter = {
    id,
    speciesId: species.id,
    kind: met.kind,
    ring: met.ring,
    prismatic: met.prismatic,
    size: met.size,
    mist: Math.max(1, Math.round(mistMax * met.mistShare)),
    mistMax,
    round: 1,
    rounds: P.rounds[species.rarity],
    phase: 'feel',
    feelings: rng.shuffle<MoodId>([species.mood, ...others]),
    feeling: null,
    charms: offerCharms(g, species, helper.charms, id, 1),
    softHits: 0,
    bestScore: 0,
    startedAt: g.now,
    mode: cmd.mode,
    ...(met.stageId ? { stageId: met.stageId } : {}),
    ...(met.atHome ? { atHome: true } : {}),
    ...(met.bound ? { bound: true } : {}),
  };
  g.emit({ type: 'encounter.start', encounter: s.encounter });
}

function encounterOf(g: Engine, phase: EncounterPhase): Encounter {
  const e = g.s.encounter;
  need(e, 'noEncounter', 'No Brumigo in front of you');
  if (e.phase !== phase) fail('notReady', `This is not the moment for that (${e.phase})`);
  return e;
}

/** The faces on the table. An update may give somebody another feeling in the middle of a meeting: its face has to be there. */
export const facesOf = ({ feelings }: Pick<Encounter, 'feelings'>, mood: MoodId): MoodId[] =>
  feelings.includes(mood) ? feelings : [...feelings.slice(0, -1), mood];

export function purifyFeeling(g: Engine, cmd: CommandOf<'purify.feeling'>): void {
  const e = encounterOf(g, 'feel');
  const mood = g.species(e.speciesId).mood;
  if (!facesOf(e, mood).includes(cmd.guess)) fail('invalid', 'That face is not on the table');
  const right = cmd.guess === mood;
  g.s.stats.feelingsAsked++;
  if (right) {
    g.s.stats.feelingsRight++;
    e.mist = Math.max(1, e.mist - P.feelingPower);
    g.xp(BALANCE.xp.feeling);
  }
  e.feeling = right ? 'right' : 'helped';
  e.phase = 'soothe';
  g.emit({ type: 'encounter.feeling', right, mood, mist: e.mist });
}

export function purifyRound(g: Engine, cmd: CommandOf<'purify.round'>): void {
  const { s } = g;
  const e = encounterOf(g, 'soothe');
  if (!e.charms.includes(cmd.charm)) fail('invalid', 'That charm is not on the table');
  const score = share(cmd.score, 'score');
  const species = g.species(e.speciesId);
  const effect = effectOn(cmd.charm, species);

  let byTreat = 0;
  const favouriteTreat = species.treat === cmd.treat;
  if (cmd.treat !== undefined) {
    if (g.item(cmd.treat).kind !== 'treat') fail('invalid', 'Only treats can be offered');
    g.take(cmd.treat);
    byTreat = favouriteTreat ? P.favouriteTreatPower : P.treatPower;
  }
  const power = P.charmPower + s.level * P.perKeeperLevel + masteryLevel(s.charms[cmd.charm]) * P.perMasteryLevel;
  const buddy = buddyElement(s, g.c);
  const byBuddy = buddy && effectOn(buddy, species) === 'soft' ? P.buddyPower : 0;
  const byCharm = power * multiplierOf(effect) + byBuddy;
  const byGame = P.gamePower * Math.max(P.minGameScore, score);

  e.mist = Math.max(0, e.mist - byCharm - byGame - byTreat);
  e.bestScore = Math.max(e.bestScore, score);
  if (effect === 'soft') {
    e.softHits++;
    s.stats.softSpots++;
    g.xp(BALANCE.xp.softSpot);
  }
  g.practise(cmd.charm, effect === 'soft' ? BALANCE.mastery.pointsPerSoft : BALANCE.mastery.pointsPerUse);
  g.emit({
    type: 'encounter.round',
    charm: cmd.charm,
    effect,
    byCharm: Math.round(byCharm),
    byGame: Math.round(byGame),
    byTreat,
    favouriteTreat,
    mist: Math.round(e.mist),
  });
  if (e.mist < 1) {
    e.mist = 0;
    e.phase = 'ribbon';
    g.emit({ type: 'encounter.ready' });
    return;
  }
  if (e.round >= e.rounds) return wanderOff(g, e);
  e.round++;
  e.charms = offerCharms(g, species, P.helper[s.profile.helper].charms, e.id, e.round);
}

/** Its rounds are over and it needs a little walk. Nothing is lost: it waits with the Mist already cleared. */
function wanderOff(g: Engine, e: Encounter): void {
  const trailMeters = e.kind === 'stage' ? 0 : BALANCE.spawn.trailM;
  g.s.encounter = null;
  g.s.stats.slipped++;
  putBack(g, e, trailMeters);
  g.emit({ type: 'slipped', speciesId: e.speciesId, trailMeters });
}

/** Remembers whom the "echo" globe will repeat. Three windows are enough for this one and for the grace of the last. */
function rememberEcho(g: Engine, element: ElementId): void {
  const window = spawnWindow(g.seen.now);
  const older = (g.s.echoes ?? []).filter((e) => e.window !== window);
  g.s.echoes = [...older, { window, element }].slice(-3);
  g.s.lastElement = element;
}

export function purifySeal(g: Engine, cmd: CommandOf<'purify.seal'>): void {
  const { s } = g;
  const e = encounterOf(g, 'ribbon');
  const quality = share(cmd.quality, 'quality');
  const species = g.species(e.speciesId);
  const creature = g.as(g.numberOf(e.id), () =>
    addCreature(s, {
      speciesId: species.id,
      origin: e.kind,
      realm: s.realm,
      now: g.now,
      level: joinLevel(s.level, e.atHome ? 0 : e.ring),
      prismatic: e.prismatic,
      size: e.size,
      love: (e.softHits + (e.feeling === 'right' ? 1 : 0)) * BALANCE.creature.joinLove,
      bound: !!e.bound,
    }),
  );
  const isNew = markAlbum(s, species.id, g.now, e.prismatic);
  s.encounter = null;
  rememberEcho(g, species.element);
  s.stats.purified++;
  s.stats.ribbons++;
  s.day.purified++;
  if (s.outing) {
    s.outing.purified.push(species.id);
    if (isNew) s.outing.newPages++;
  }
  const R = BALANCE.reward;
  g.earn('buttons', R.purifyButtons[species.rarity] + (isNew ? R.newPageButtons : 0), 'purify');
  g.earn('thread', R.purifyThread[species.rarity], 'purify');
  g.xp(BALANCE.xp.purify[species.rarity] + (isNew ? BALANCE.xp.newPage : 0));
  if (cmd.duet) {
    s.stats.duets++;
    s.stats.together++;
    g.xp(BALANCE.xp.duet);
  }
  // the guardian of a globe also frees it while another globe is placed
  const home = e.stageId ? g.c.realms.find((r) => r.stages.some((x) => x.id === e.stageId)) : undefined;
  const fact: GameEvent = {
    type: 'purified',
    creature: { ...creature },
    speciesId: species.id,
    element: species.element,
    rarity: species.rarity,
    ring: e.ring,
    isNew,
    seal: species.seal,
    grade: gradeOf(quality),
    softHits: e.softHits,
    duet: !!cmd.duet,
    kind: e.kind,
  };
  g.emit(fact, home?.id);
  if (cmd.duet) g.emit({ type: 'together', what: 'duet' });
}

/** It waits right here, with the cleared Mist still gone. */
export function leaveEncounter(g: Engine): void {
  const e = g.s.encounter;
  if (!e) return;
  g.s.encounter = null;
  putBack(g, e, 0, P.leaveMist);
}

export function purifyLeave(g: Engine): void {
  need(g.s.encounter, 'noEncounter', 'No Brumigo in front of you');
  leaveEncounter(g);
}
