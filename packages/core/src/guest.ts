/**
 * Moves the progress of a guest into a family account. A guest's save was written by a phone that nobody checked,
 * so the account starts fresh and takes over only what can exist, cut to amounts far above honest play
 * (BALANCE.guestLimits). Creatures become `bound`: invented ones can never be traded.
 */

import { BALANCE } from './balance.ts';
import { activeEvents, eventRun } from './calendar.ts';
import type { GameContent, QuestDef } from './content-types.ts';
import { levelLimit, maxLove, newUid } from './creature.ts';
import { isFlagKey, isRuleFlag } from './flags.ts';
import type { ElementId, Ring } from './ids.ts';
import { COSMETIC_SLOTS, ELEMENTS } from './ids.ts';
import { cleanPetName } from './nicknames.ts';
import { targetOf } from './objectives.ts';
import { clampSafety, lightCap, newPlayer, newRealmProgress, xpToNext } from './player.ts';
import { OWN_TIERS } from './quests.ts';
import { hash32 } from './rng.ts';
import { legendOf } from './spawn.ts';
import type { AlbumEntry, Creature, PlayerState, QuestState, RealmProgress, SizeClass, Trail } from './state.ts';
import { DAY, dayKey, isDayKey, weekKey } from './time.ts';

const LIMIT = BALANCE.guestLimits;
const SIZES: readonly SizeClass[] = ['tiny', 'normal', 'big'];
const sizeOf = (v: unknown): SizeClass => SIZES.find((s) => s === v) ?? 'normal';

type Loose = Record<string, unknown>;
const dict = (v: unknown): Loose => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Loose) : {});
const list = (v: unknown): Loose[] => (Array.isArray(v) ? v.map(dict) : []);
const entries = (v: unknown): Array<[string, Loose]> => Object.entries(dict(v)).map(([k, x]) => [k, dict(x)]);
/** An id, or nothing. String() would throw at an object that says it is one. */
const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const number = (v: unknown, max: number, min = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : min;
const whole = (v: unknown, max: number, min = 0): number => Math.floor(number(v, max, min));
/** A day that has begun somewhere on Earth. A clock that was ahead, or an invented day, brings none. */
const begunDay = (v: unknown, now: number): string =>
  typeof v === 'string' && isDayKey(v) && v <= dayKey({ now: now + DAY, tz: 0 }) ? v : '';
const weekOr = (v: unknown, other: string): string => (typeof v === 'string' && /^\d{4}-W\d\d$/.test(v) ? v : other);
/** A week that has begun somewhere on Earth. In a family the latest week counts, so a clock that was ahead stays behind. */
const begunWeek = (v: unknown, now: number): string => {
  const last = weekKey({ now: now + DAY, tz: 0 });
  const week = weekOr(v, '');
  return week > last ? last : week;
};

/** Looks that were earned. What only the family store sells was never paid by a guest. */
function earnedLooks(content: GameContent, owned: unknown, level: number): string[] {
  const forMoney = new Set(
    [...content.allOffersById.values()].flatMap((o) =>
      o.price.currency === 'real' ? o.grants.flatMap((x) => (x.type === 'cosmetic' ? [x.id] : [])) : [],
    ),
  );
  const mine = new Set(Array.isArray(owned) ? owned : []);
  return content.cosmetics
    .filter((c) => mine.has(c.id) && !forMoney.has(c.id) && (c.source !== 'level' || (c.unlockLevel ?? 0) <= level))
    .map((c) => c.id);
}

function takeBag(content: GameContent, bag: unknown): PlayerState['bag'] {
  const out: PlayerState['bag'] = {};
  for (const [id, qty] of Object.entries(dict(bag))) {
    const kind = content.itemById.get(id)?.kind;
    if (!kind) continue;
    const n = whole(qty, kind === 'ride' || kind === 'gate' ? LIMIT.shortcutsEach : LIMIT.itemEach);
    if (n > 0) out[id] = n;
  }
  return out;
}

function takeCreature(content: GameContent, c: Loose, keeperLevel: number, now: number): Creature | null {
  const species = content.speciesById.get(text(c['speciesId']));
  if (!species) return null;
  const name = cleanPetName(c['nickname']);
  const origins: Array<Creature['origin']> = ['wild', 'walkby', 'trail', 'called', 'stage', 'seed', 'gift', 'starter'];
  return {
    uid: '',
    speciesId: species.id,
    level: whole(c['level'], levelLimit(keeperLevel), 1),
    love: whole(c['love'], maxLove()),
    prismatic: c['prismatic'] === true,
    size: sizeOf(c['size']),
    ...(name ? { nickname: name } : {}),
    ...(c['favourite'] === true ? { favourite: true } : {}),
    metAt: whole(c['metAt'], now),
    metRealm: content.realmById.has(text(c['metRealm'])) ? text(c['metRealm']) : content.realms[0]!.id,
    origin: origins.find((o) => o === c['origin']) ?? 'gift',
    buddyMeters: number(c['buddyMeters'], 1e7),
    sinceGlowUp: number(c['sinceGlowUp'], 1e7),
    bound: true,
  };
}

interface Friend {
  oldUid: string;
  creature: Creature;
}

/** Everybody comes along. If they are more than fit: buddy and team first, then the favourites, then those with the most love. */
function closest(friends: Friend[], beside: ReadonlySet<string>): Friend[] {
  if (friends.length <= LIMIT.creatures) return friends;
  const rank = ({ oldUid, creature }: Friend): number => (beside.has(oldUid) ? 2 : creature.favourite ? 1 : 0);
  const byLove = (a: Friend, b: Friend): number =>
    rank(b) - rank(a) || b.creature.love - a.creature.love || b.creature.level - a.creature.level;
  const kept = new Set([...friends].sort(byLove).slice(0, LIMIT.creatures));
  return friends.filter((f) => kept.has(f));
}

function takeAlbum(content: GameContent, album: unknown, creatures: Creature[], now: number): PlayerState['album'] {
  const out: PlayerState['album'] = {};
  for (const [id, e] of entries(album)) {
    if (!content.speciesById.has(id)) continue;
    const purified = whole(e['purified'], 1e5);
    const entry: AlbumEntry = { seen: whole(e['seen'], 1e5), purified, prismatic: whole(e['prismatic'], purified) };
    if (purified > 0) entry.firstAt = whole(e['firstAt'], now);
    if (purified > 0 && e['talked'] === true) entry.talked = true;
    out[id] = entry;
  }
  for (const c of creatures)
    out[c.speciesId] ??= { seen: 1, purified: 1, prismatic: c.prismatic ? 1 : 0, firstAt: c.metAt };
  return out;
}

/** Globes open one after the other, whatever the save says. */
function takeRealms(content: GameContent, realms: unknown, now: number): PlayerState['realms'] {
  const saved = dict(realms);
  const out: PlayerState['realms'] = {};
  for (const def of [...content.realms].sort((a, b) => a.order - b.order)) {
    const from = dict(saved[def.id]);
    const unlocked = !def.unlockAfter || !!out[def.unlockAfter]?.cleared;
    const p: RealmProgress = newRealmProgress(unlocked);
    out[def.id] = p;
    if (!unlocked) continue;
    p.stage = whole(from['stage'], def.stages.length);
    p.introSeen = from['introSeen'] === true;
    p.cleared = p.stage === def.stages.length;
    if (p.cleared) p.clearedAt = whole(from['clearedAt'], now);
    const steps = dict(from['stages']);
    def.stages.slice(0, p.stage + 1).forEach((stage, i) => {
      const s = dict(steps[stage.id]);
      const cleared = i < p.stage;
      const values = (goals: typeof stage.goals, v: unknown): number[] =>
        goals.map((o, k) => number(Array.isArray(v) ? v[k] : 0, targetOf(o)));
      p.stages[stage.id] = {
        goals: cleared ? stage.goals.map(targetOf) : values(stage.goals, s['goals']),
        bonus: values(stage.bonus ?? [], s['bonus']),
        cleared,
        stars: (cleared ? whole(s['stars'], 3, 1) : 0) as 0 | 1 | 2 | 3,
        bonusClaimed: s['bonusClaimed'] === true,
      };
    });
  }
  return out;
}

/** Is there somebody among the rewards? For a family jar it is the legend, see legendTrail(). */
const bringsSomebody = ({ tier, rewards }: QuestDef): boolean =>
  tier === 'family' || rewards.some((r) => r.type === 'meet' || r.type === 'creature' || r.type === 'seed');

/**
 * Keeps what was done and claimed, so that nothing is lost and nothing is given twice. Whoever comes for something that
 * was done on the phone is `bound`: otherwise a made-up full jar would bring a legend to trade.
 */
function takeQuests(content: GameContent, board: unknown, tiers: ReadonlyArray<QuestDef['tier']>): QuestState[] {
  const taken = new Set<string>();
  return list(board).flatMap((q) => {
    const def = content.questById.get(text(q['id']));
    if (!def || !tiers.includes(def.tier) || taken.has(def.id)) return [];
    taken.add(def.id);
    const target = targetOf(def.objective);
    const asked = dict(q['objective']);
    // a walking goal was fitted to the legs of the player; everything else is taken from the content, like a jar that
    // the whole family fills
    const meters = whole(asked['meters'], target * 2, target / 4);
    const fitted = def.objective.kind === 'walk' && def.tier !== 'family';
    const objective = fitted ? { ...def.objective, meters } : def.objective;
    const progress = number(q['progress'], targetOf(objective));
    const claimed = q['claimed'] === true;
    const bound = progress > 0 && !claimed && bringsSomebody(def);
    return [{ id: def.id, objective, progress, claimed, ...(bound ? { bound: true as const } : {}) }];
  });
}

/** Whom the player was just meeting when the phone was closed. It waits right here, with the cleared Mist still gone. */
function justMet(from: Loose): Loose[] {
  const met = dict(from['encounter']);
  return [{ ...met, metersLeft: 0, mistShare: number(met['mist'], 1e6) / number(met['mistMax'], 1e6, 1) }];
}

/**
 * Whoever the player is walking after, one of each kind and the nearest first. Who has come to the end of its trail and
 * already stands there counts as well, and so does somebody in the middle of a meeting.
 * @param mayCome Asked once for each kind.
 */
function takeTrails(from: Loose, mayCome: (speciesId: string) => boolean, now: number): Array<Omit<Trail, 'id'>> {
  const { maxTrails, trailM, legendTrailM, waitDays } = BALANCE.spawn;
  const here: Loose[] = [
    ...justMet(from).filter((p) => p['kind'] !== 'stage'),
    ...list(from['personal'])
      .filter((p) => p['kind'] === 'trail')
      .map((p) => ({ ...p, metersLeft: 0 })),
  ];
  const metersOf = (t: Loose): number => number(t['metersLeft'], Math.max(trailM, legendTrailM));
  const nearest = new Map<string, Loose>();
  for (const t of [...here, ...list(from['trails'])].sort((a, b) => metersOf(a) - metersOf(b))) {
    const speciesId = text(t['speciesId']);
    if (!nearest.has(speciesId)) nearest.set(speciesId, t);
  }
  return [...nearest]
    .filter(([speciesId]) => mayCome(speciesId))
    .slice(0, maxTrails)
    .map(([speciesId, t]) => ({
      speciesId,
      prismatic: false,
      size: sizeOf(t['size']),
      ring: whole(t['ring'], 2) as Ring,
      metersLeft: metersOf(t),
      mistShare: number(t['mistShare'] ?? 1, 1, BALANCE.purify.leaveMist),
      expiresAt: now + waitDays * DAY,
      bound: true,
    }));
}

/** @param now Time of the server. Left out = the last time the guest played. */
export function adoptGuest(save: PlayerState, id: string, content: GameContent, now?: number): PlayerState {
  const from = dict(JSON.parse(JSON.stringify(save ?? {})));
  const time = whole(now ?? from['updatedAt'], Date.UTC(2199, 0, 1), Date.UTC(2020, 0, 1));
  const next = newPlayer(content, { id, now: time, profile: dict(from['profile']) });
  const old = {
    day: dict(from['day']),
    quests: dict(from['quests']),
    walkGoal: dict(from['walkGoal']),
    trail: dict(from['trail']),
    wallet: dict(from['wallet']),
    wardrobe: dict(from['wardrobe']),
    charms: dict(from['charms']),
    stats: dict(from['stats']),
    safety: dict(from['safety']),
  };

  next.createdAt = whole(from['createdAt'], time, Date.UTC(2020, 0, 1));
  next.flavour = whole(from['flavour'], 63);
  next.rng = whole(from['rng'], 1e9, 1);
  next.seq = whole(from['seq'], 1e9);
  next.level = whole(from['level'], LIMIT.level, 1);
  next.xp = whole(from['xp'], xpToNext(next.level) - 1);
  next.wallet = {
    buttons: whole(old.wallet['buttons'], LIMIT.buttons),
    thread: whole(old.wallet['thread'], LIMIT.thread),
  };
  next.light = { current: whole(dict(from['light'])['current'], lightCap(next)), carryMeters: 0 };
  next.bag = takeBag(content, from['bag']);

  next.wardrobe.owned = [
    ...new Set([...next.wardrobe.owned, ...earnedLooks(content, old.wardrobe['owned'], next.level)]),
  ];
  for (const slot of COSMETIC_SLOTS) {
    const worn = text(dict(old.wardrobe['equipped'])[slot]);
    if (next.wardrobe.owned.includes(worn) && content.cosmeticById.get(worn)?.slot === slot)
      next.wardrobe.equipped[slot] = worn;
  }

  const oldTeam = Array.isArray(from['team']) ? from['team'].map(text) : [];
  const friends = entries(from['creatures']).flatMap(([oldUid, c]) => {
    const creature = takeCreature(content, c, next.level, time);
    return creature ? [{ oldUid, creature }] : [];
  });
  const newUids = new Map<string, string>();
  for (const { oldUid, creature } of closest(friends, new Set([text(from['buddy']), ...oldTeam]))) {
    creature.uid = newUid(next);
    next.creatures[creature.uid] = creature;
    newUids.set(oldUid, creature.uid);
  }
  const team = oldTeam.flatMap((uid) => newUids.get(uid) ?? []);
  next.team = [...new Set(team)].slice(0, BALANCE.creature.teamSize);
  next.buddy = newUids.get(text(from['buddy'])) ?? null;
  next.album = takeAlbum(content, from['album'], Object.values(next.creatures), time);
  const mastered = BALANCE.mastery.thresholds.at(-1)!;
  next.charms = Object.fromEntries(ELEMENTS.map((e) => [e, whole(old.charms[e], mastered)])) as Record<
    ElementId,
    number
  >;

  next.realms = takeRealms(content, from['realms'], time);
  if (next.realms[text(from['realm'])]?.unlocked) next.realm = text(from['realm']);
  next.quests = {
    walk: takeQuests(content, old.quests['walk'], [...OWN_TIERS, 'together']).slice(0, OWN_TIERS.length + 1),
    page: whole(old.quests['page'], 1e9),
    stitches: whole(old.quests['stitches'], BALANCE.quests.stitchesPerCard - 1),
    family: takeQuests(content, old.quests['family'], ['family']).slice(0, 1),
    familyNumber: whole(old.quests['familyNumber'], 1e4),
    familyWeek: begunWeek(old.quests['familyWeek'], time),
    weekKey: weekOr(old.quests['weekKey'], ''),
    // only the festivals of these days: a made-up run would hand out its rewards again
    events: Object.fromEntries(
      [-DAY, 0, DAY].flatMap((shift) => {
        const clock = { now: time + shift, tz: 0 };
        return activeEvents(content, clock).flatMap((e) => {
          const run = eventRun(e, clock);
          const board = takeQuests(content, dict(old.quests['events'])[run], ['event']).filter((q) =>
            e.quests.some((x) => x.id === q.id),
          );
          return board.length ? [[run, board] as const] : [];
        });
      }),
    ),
  };

  // seeds that were earned keep growing; what they contain is known to the player already
  const isSeed = (x: Loose): boolean => {
    const s = content.speciesById.get(text(x['speciesId']));
    return !!s && s.rarity !== 'legendary' && s.role !== 'guardian';
  };
  const longest = BALANCE.garden.meters.epic;
  next.pots = list(from['pots'])
    .slice(0, BALANCE.garden.maxPots)
    .map((pot, i) => {
      const seed = dict(pot['seed']);
      if (!isSeed(seed)) return { id: i + 1, seed: null };
      const speciesId = text(seed['speciesId']);
      const meters = whole(seed['meters'], longest, BALANCE.garden.meters.common);
      const walked = number(seed['walked'], meters);
      return { id: i + 1, seed: { speciesId, pool: [speciesId], meters, walked, plantedAt: time, bound: true } };
    });
  while (next.pots.length < BALANCE.garden.startPots) next.pots.push({ id: next.pots.length + 1, seed: null });
  next.seedBox = list(from['seedBox'])
    .filter(isSeed)
    .slice(0, LIMIT.seeds)
    .map((x) => ({
      id: `s${(next.nextUid++).toString(36)}`,
      speciesId: text(x['speciesId']),
      meters: whole(x['meters'], longest, BALANCE.garden.meters.common),
      bound: true,
    }));

  // guardians and festival legends that were already won keep waiting
  const promised = new Set([
    ...content.realms.map((r) => r.guardian),
    ...[...content.questById.values()].flatMap((q) =>
      q.rewards.flatMap((r) => (r.type === 'meet' ? [r.speciesId] : [])),
    ),
  ]);
  next.personal = [...justMet(from), ...list(from['personal'])].flatMap((p) => {
    const speciesId = text(p['speciesId']);
    if (p['kind'] !== 'stage' || !promised.delete(speciesId) || next.album[speciesId]?.purified) return [];
    const n = next.nextUid++;
    const stageId = content.realms.flatMap((r) => r.stages).find((s) => s.id === p['stageId'])?.id;
    return [
      {
        id: `p${n.toString(36)}`,
        speciesId,
        kind: 'stage' as const,
        ring: whole(p['ring'], 2) as Ring,
        prismatic: false,
        size: 'normal' as const,
        placeSeed: hash32(id, 'place', n),
        bornAt: time,
        expiresAt: time + BALANCE.spawn.waitDays * DAY,
        mistShare: number(p['mistShare'] ?? 1, 1, BALANCE.purify.leaveMist),
        bound: true as const,
        ...(stageId ? { stageId } : {}),
      },
    ];
  });

  // A legend walks at the edge of a globe that is free, and ahead of somebody who has filled a family jar. The save cannot
  // prove it, so `bound` is the answer to a made-up one. A guardian never leaves a trail, it stays where it was cheered up
  const legends = new Set(
    content.realms.flatMap((r) => (next.realms[r.id]?.cleared ? (legendOf(content, r.id)?.id ?? []) : [])),
  );
  const mayCome = (speciesId: string): boolean => {
    const species = content.speciesById.get(speciesId);
    if (!species || species.role === 'guardian') return false;
    if (species.rarity !== 'legendary' || legends.has(speciesId)) return true;
    return promised.delete(speciesId) && !next.album[speciesId]?.purified;
  };
  next.trails = takeTrails(from, mayCome, time).map((t) => ({ id: `t${(next.nextUid++).toString(36)}`, ...t }));

  next.day.dayKey = begunDay(old.day['dayKey'], time);
  for (const key of ['meters', 'activeMs'] as const) next.day[key] = number(old.day[key], 1e8);
  for (const key of ['purified', 'strollPurified', 'talks', 'outings'] as const)
    next.day[key] = whole(old.day[key], 1e8);
  const round = BALANCE.walkGoals[next.profile.ageBand];
  const reached = whole(old.walkGoal['reached'], round.length - 1);
  next.walkGoal = {
    reached,
    meters: number(old.walkGoal['meters'], round[reached]! - 1, reached ? round[reached - 1]! : 0),
  };
  // whole names as the rules write them: one that was cut could end with half a sign, and no database keeps that
  for (const [key, n] of Object.entries(dict(old.day['uses'])).slice(0, 200))
    if (/^[\w.:-]{1,80}$/.test(key)) next.day.uses[key] = whole(n, 1e4);

  next.safety = clampSafety({
    ...next.safety,
    ...old.safety,
    modes: { ...next.safety.modes, ...dict(old.safety['modes']) },
  });
  // a guest never had the live map; the account asks again
  next.safety.modes.gps = false;
  next.safety.purchases = 'off';

  const outings = whole(old.trail['outings'], LIMIT.outings);
  next.trail = {
    outings,
    weekKey: next.quests.weekKey,
    thisWeek: whole(old.trail['thisWeek'], Math.min(50, outings)),
    lastDay: begunDay(old.trail['lastDay'], time),
  };
  for (const [key, v] of Object.entries(dict(from['flags'])).slice(0, BALANCE.limits.flags)) {
    if ((isFlagKey(key) || isRuleFlag(key, content)) && typeof v === 'number' && Number.isFinite(v))
      next.flags[key] = v + 0;
  }
  for (const key of Object.keys(next.stats) as Array<keyof PlayerState['stats']>)
    next.stats[key] = number(old.stats[key], 1e9);
  return next;
}

/**
 * The way back of adoptGuest: a phone goes on without the account it belonged to. Everything stays as it is, only what nobody can answer for
 * any more ends: purchases, and the live map, which needs a confirmed address. The next tick makes the seeds of a guest.
 */
export function leaveAccount(state: PlayerState, id: string): PlayerState {
  const { safety } = state;
  const { steps, stroll } = safety.modes;
  return {
    ...state,
    id,
    guest: true,
    seeds: {},
    safety: { ...safety, purchases: 'off', modes: { gps: false, steps: steps || !stroll, stroll } },
  };
}
