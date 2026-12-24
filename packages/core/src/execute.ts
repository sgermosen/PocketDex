/**
 * The reducer. execute(state, command, ctx) returns a new state and the facts that happened.
 * It is pure and deterministic: the app runs it instantly, the server runs it again and its result counts.
 */
import { produce } from 'immer';
import type { ElementId, MoodId, Ring, SpeciesId } from './ids.ts';
import type { Command, Ctx, GameEvent, Result } from './commands.ts';
import type { Encounter, PlayerState } from './state.ts';
import type { Species } from './content-types.ts';
import { AGE_BANDS, COSMETIC_SLOTS, ELEMENTS, MOODS, WALK_MODES } from './ids.ts';
import { BALANCE } from './balance.ts';
import { activeEvents, eventRun } from './calendar.ts';
import { charmEffect, charmMultiplier, softSpotsOf } from './chart.ts';
import { addCreature, buddyElement, glowUpCheck, heartsOf, levelCost, levelLimit, markAlbum } from './creature.ts';
import { Engine, masteryLevel } from './engine.ts';
import { GameError, fail, need } from './errors.ts';
import { cleanPetName, isNickname } from './nicknames.ts';
import { matchSeed, replayMatch, soloSetup } from './match.ts';
import { clampSafety, defaultSafety, lightCap, newDay, newRealmProgress } from './player.ts';
import { allQuests, dailyQuests, fitObjective, questDone, syncEventQuests, weeklyQuest } from './quests.ts';
import { gradeOf } from './ribbon.ts';
import { hash32 } from './rng.ts';
import { currentStage, readyForMatch, stageProgress } from './saga.ts';
import { MAX_SLOTS, rollCreature, spawnWindow, wellAt, wildAt } from './spawn.ts';
import { DAY, MINUTE, dayKey, daysBetween, inDailyWindow, minuteOfDay, weekKey } from './time.ts';

type Of<T extends Command['type']> = Extract<Command, { type: T }>;

export function execute(state: PlayerState, cmd: Command, ctx: Ctx): Result {
  let events: GameEvent[] = [];
  try {
    const next = produce(state, (draft) => {
      const engine = new Engine(draft as PlayerState, ctx);
      run(engine, cmd);
      draft.seq++;
      draft.updatedAt = ctx.now;
      // events may point at draft objects, which die with this function: detach them (they are plain data)
      events = JSON.parse(JSON.stringify(engine.events)) as GameEvent[];
    });
    return { ok: true, state: next, events };
  } catch (e) {
    if (e instanceof GameError) return { ok: false, error: e.code, message: e.message };
    throw e;
  }
}

function run(g: Engine, cmd: Command): void {
  switch (cmd.type) {
    case 'tick':
      return tick(g, cmd);
    case 'outing.start':
      return outingStart(g, cmd);
    case 'outing.end':
      return outingEnd(g);
    case 'outing.extend':
      return outingExtend(g);
    case 'walk':
      return walk(g, cmd);
    case 'globe.place':
      return globePlace(g, cmd);
    case 'purify.start':
      return purifyStart(g, cmd);
    case 'purify.feeling':
      return purifyFeeling(g, cmd);
    case 'purify.round':
      return purifyRound(g, cmd);
    case 'purify.seal':
      return purifySeal(g, cmd);
    case 'purify.leave':
      return purifyLeave(g);
    case 'well.open':
      return wellOpen(g, cmd);
    case 'creature.buddy':
      return creatureBuddy(g, cmd);
    case 'creature.team':
      return creatureTeam(g, cmd);
    case 'creature.feed':
      return creatureFeed(g, cmd);
    case 'creature.level':
      return creatureLevel(g, cmd);
    case 'creature.glowup':
      return creatureGlowUp(g, cmd);
    case 'creature.release':
      return creatureRelease(g, cmd);
    case 'creature.rename':
      return creatureRename(g, cmd);
    case 'creature.favourite':
      owned(g, cmd.uid).favourite = !!cmd.on;
      return;
    case 'pot.plant':
      return potPlant(g, cmd);
    case 'pot.open':
      return potOpen(g, cmd);
    case 'item.use':
      return itemUse(g, cmd);
    case 'quest.claim':
      return questClaim(g, cmd);
    case 'quest.dailyBonus':
      return questDailyBonus(g);
    case 'stage.bonus':
      return stageBonus(g, cmd);
    case 'realm.select':
      return realmSelect(g, cmd);
    case 'realm.introSeen':
      realmOf(g, cmd.realm).introSeen = true;
      return;
    case 'match.finish':
      return matchFinish(g, cmd);
    case 'talk':
      return talk(g, cmd);
    case 'shop.buy':
      return shopBuy(g, cmd);
    case 'wardrobe.equip':
      return wardrobeEquip(g, cmd);
    case 'profile.update':
      return profileUpdate(g, cmd);
    case 'starter.choose':
      return starterChoose(g, cmd);
    case 'flag':
      return setFlag(g, cmd);
    case 'safety.update':
      return safetyUpdate(g, cmd);
    case 'sys.grant':
      g.grant(cmd.grants, cmd.reason, cmd.reason.startsWith('store:'));
      return;
    case 'sys.trade':
      return sysTrade(g, cmd);
    case 'sys.purchase':
      return sysPurchase(g, cmd);
    case 'sys.revoke':
      return sysRevoke(g, cmd);
    case 'sys.match':
      return sysMatch(g, cmd);
    case 'sys.family':
      return sysFamily(g, cmd);
    case 'sys.seeds':
      g.s.seeds = Object.fromEntries(Object.entries(cmd.seeds).slice(-4));
      return;
    default:
      return fail('unknown', `Unknown command ${(cmd as { type: string }).type}`);
  }
}

// ------------------------------------------------------------------ helpers

const owned = (g: Engine, uid: string) => {
  const c = Object.hasOwn(g.s.creatures, uid) ? g.s.creatures[uid] : undefined;
  need(c, 'notFound', 'You do not have this Brumigo');
  return c;
};

const realmOf = (g: Engine, id: string) => {
  need(g.c.realmById.has(id), 'notFound', `Unknown globe ${id}`);
  const p = g.s.realms[id];
  need(p, 'locked', 'This globe is still sleeping');
  return p;
};

const finite = (v: unknown, what: string): number => {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail('invalid', `${what} must be a number`);
  return v as number;
};

const quietNow = (g: Engine): boolean =>
  !g.ctx.sandbox && inDailyWindow(minuteOfDay(g.ctx), g.s.safety.quietFrom, g.s.safety.quietTo);

const minutesUsedUp = (g: Engine): boolean =>
  !g.ctx.sandbox && g.s.safety.dailyMinutes > 0 && g.s.day.activeMs >= g.s.safety.dailyMinutes * MINUTE;

/** Rolls days, weeks, spawn windows and expiries. Runs before every timed command, so none can be forgotten. */
function rollCalendar(g: Engine): void {
  const { s, c } = g;
  const today = dayKey(g.ctx);
  if (s.day.dayKey !== today) {
    s.day = newDay(today);
    if (s.light.current < BALANCE.light.sunrise) g.light(BALANCE.light.sunrise - s.light.current, 'sunrise');
    s.quests.dayKey = today;
    s.quests.daily = dailyQuests(c, s, today);
    s.quests.dailyBonusClaimed = false;
    g.emit({ type: 'day.new', dayKey: today });
  }
  if (s.guest && s.seeds[today] === undefined) {
    const kept = Object.entries(s.seeds).filter(([k]) => Math.abs(daysBetween(k, today)) <= 1);
    s.seeds = { ...Object.fromEntries(kept), [today]: hash32(s.id, 'seed', today) };
  }
  const week = weekKey(g.ctx);
  if (s.quests.weekKey !== week) {
    s.quests.weekKey = week;
    const q = weeklyQuest(c, week);
    s.quests.weekly = q ? [{ id: q.id, objective: fitObjective(q.objective, s.profile.ageBand), progress: 0, claimed: false }] : [];
    // one free ride a week; it does not pile up
    const ride = c.items.find((i) => i.effect.type === 'ride');
    if (ride && !s.bag[ride.id]) s.bag[ride.id] = 1;
  }
  if (s.trail.weekKey !== week) {
    s.trail.weekKey = week;
    s.trail.thisWeek = 0;
  }
  syncEventQuests(c, s, g.ctx);

  const w = spawnWindow(g.now);
  if (s.lastElement && s.echo?.window !== w) s.echo = { window: w, element: s.lastElement };

  s.personal = s.personal.filter((p) => p.expiresAt > g.now);
  s.trails = s.trails.filter((t) => t.expiresAt > g.now);
  s.boosts = s.boosts.filter((b) => b.until > g.now);
  if (s.walkWell && s.walkWell.expiresAt <= g.now) s.walkWell = null;
  if (s.chime && s.chime.until <= g.now) s.chime = null;
  if (s.finder && s.finder.until <= g.now) s.finder = null;
  for (const [key, until] of Object.entries(s.claims)) if (until <= g.now) delete s.claims[key];
}

function sunset(g: Engine): void {
  const o = g.s.outing;
  if (!o || o.sunset) return;
  o.sunset = true;
  g.events.push({ type: 'outing.sunset' });
}

// ------------------------------------------------------------------ time and movement

function tick(g: Engine, cmd: Of<'tick'>): void {
  rollCalendar(g);
  const o = g.s.outing;
  if (!o || o.sunset) return;
  // a tick never counts more than two minutes, so a sleeping phone does not burn daylight
  const ms = Math.min(2 * MINUTE, Math.max(0, finite(cmd.activeMs, 'activeMs')));
  const before = o.daylightMs - o.activeMs;
  o.activeMs += ms;
  g.s.day.activeMs += ms;
  const left = o.daylightMs - o.activeMs;
  const dusk = BALANCE.limits.duskWarningMinutes * MINUTE;
  if (before > dusk && left <= dusk && left > 0) g.events.push({ type: 'outing.dusk', msLeft: left });
  if (left <= 0) return sunset(g);
  if (minutesUsedUp(g)) {
    g.events.push({ type: 'sleepy', reason: 'minutes' });
    return sunset(g);
  }
  if (quietNow(g)) {
    g.events.push({ type: 'sleepy', reason: 'quiet' });
    sunset(g);
  }
}

function outingStart(g: Engine, cmd: Of<'outing.start'>): void {
  rollCalendar(g);
  const s = g.s;
  if (s.outing) fail('busy', 'You are already out');
  if (quietNow(g)) fail('quietHours', 'The globe is sleeping now');
  if (minutesUsedUp(g)) fail('sleepy', 'That was a full day. The globe is resting');
  if (s.safety.requireHandshake && !cmd.together) fail('parentOnly', 'This adventure starts with two');
  s.outing = {
    startedAt: g.now,
    activeMs: 0,
    daylightMs: s.safety.outingMinutes * MINUTE,
    extended: false,
    together: !!cmd.together,
    meters: 0,
    purified: [],
    newPages: 0,
    wells: 0,
    talks: 0,
    sunset: false,
  };
  s.day.outings++;
  g.emit({ type: 'outing.started', daylightMs: s.outing.daylightMs, together: s.outing.together });
  if (cmd.together) {
    s.stats.together++;
    if (s.day.outings <= BALANCE.limits.campfiresPerDay) g.light(BALANCE.light.handshake, 'handshake');
    g.emit({ type: 'together', what: 'handshake' });
  }
}

function outingEnd(g: Engine): void {
  rollCalendar(g);
  const s = g.s;
  const o = s.outing;
  need(o, 'noOuting', 'There is no outing to finish');
  if (s.encounter) leaveEncounter(g);
  const real = o.meters >= BALANCE.limits.campfireMinMeters || o.purified.length > 0;
  const today = s.day.dayKey;
  let grants: Array<{ type: 'buttons'; amount: number }> = [];
  if (real) {
    s.stats.outings++;
    s.trail.outings++;
    s.trail.thisWeek++;
    s.trail.lastDay = today;
    if ((s.day.uses['campfire'] ?? 0) < BALANCE.limits.campfiresPerDay) {
      s.day.uses['campfire'] = (s.day.uses['campfire'] ?? 0) + 1;
      const amount = BALANCE.reward.campfireButtons + (o.together ? BALANCE.reward.campfireTogetherButtons : 0);
      grants = [{ type: 'buttons', amount }];
      g.grant(grants, 'campfire');
    }
  }
  g.emit({ type: 'outing.ended', outing: { ...o }, grants });
  s.outing = null;
}

function outingExtend(g: Engine): void {
  const o = g.s.outing;
  need(o, 'noOuting', 'There is no outing');
  if (o.extended) fail('alreadyClaimed', 'Already extended once');
  if (quietNow(g)) fail('quietHours', 'The globe is sleeping now');
  if (minutesUsedUp(g)) fail('sleepy', 'That was a full day');
  o.extended = true;
  o.daylightMs = Math.max(o.daylightMs, o.activeMs) + BALANCE.limits.outingExtendMinutes * MINUTE;
  o.sunset = false;
}

function walk(g: Engine, cmd: Of<'walk'>): void {
  rollCalendar(g);
  const s = g.s;
  const o = s.outing;
  need(o, 'noOuting', 'Start an outing first');
  const meters = finite(cmd.meters, 'meters');
  const ms = finite(cmd.ms, 'ms');
  if (!WALK_MODES.includes(cmd.mode) || ![0, 1, 2].includes(cmd.ring)) fail('invalid', 'Unknown mode or ring');
  if (meters <= 0 || ms <= 0) fail('invalid', 'Nothing walked');
  if (!s.safety.modes[cmd.mode]) fail('forbidden', 'This way of moving is switched off');
  const stroll = cmd.mode === 'stroll';
  const L = BALANCE.limits;
  let m = Math.min(meters, (ms / 1000) * L.maxSpeedMs);
  const cap = stroll ? (s.safety.gentle ? L.gentleMetersPerDay : L.strollMetersPerDay) : L.metersPerDay;
  const used = stroll ? (s.day.uses['stroll'] ?? 0) : s.day.meters;
  if (!g.ctx.sandbox) m = Math.min(m, cap - used);
  if (m <= 0) fail(stroll ? 'strollCap' : 'dailyCap', 'That is enough walking for today');
  if (stroll) s.day.uses['stroll'] = used + m;

  const full = !stroll || s.safety.gentle;
  o.meters += m;
  s.stats.meters += m;
  s.stats[cmd.mode === 'gps' ? 'gpsMeters' : cmd.mode === 'steps' ? 'stepMeters' : 'strollMeters'] += m;

  // light
  s.light.carryMeters += m * (full ? 1 : L.strollLightShare);
  const units = Math.floor(s.light.carryMeters / BALANCE.light.metersPerLight);
  if (units > 0) {
    s.light.carryMeters -= units * BALANCE.light.metersPerLight;
    g.light(units * g.boost('light'), 'walk');
  }
  if (s.light.current >= lightCap(s, g.now)) s.light.carryMeters = Math.min(s.light.carryMeters, BALANCE.light.metersPerLight - 1);

  g.xp((m / 100) * BALANCE.xp.per100m);

  // buddy
  const buddy = s.buddy ? s.creatures[s.buddy] : undefined;
  if (buddy) {
    const before = Math.floor(buddy.buddyMeters / 100);
    buddy.buddyMeters += m;
    buddy.sinceGlowUp += m;
    const steps = Math.floor(buddy.buddyMeters / 100) - before;
    if (steps > 0) g.love(buddy.uid, steps * BALANCE.creature.lovePer100mBuddy);
  }

  if (full) {
    const before = s.day.meters;
    s.day.meters += m;
    for (const pot of s.pots) {
      if (!pot.seed || pot.seed.walked >= pot.seed.meters) continue;
      pot.seed.walked = Math.min(pot.seed.meters, pot.seed.walked + m);
      if (pot.seed.walked >= pot.seed.meters) g.events.push({ type: 'pot.ready', pot: pot.id });
    }
    BALANCE.walkGoals[s.profile.ageBand].forEach((goal, i) => {
      if (before < goal && s.day.meters >= goal) {
        s.day.goalsReached = i + 1;
        g.emit({ type: 'walk.goal', index: i, meters: goal });
        g.earn('buttons', BALANCE.reward.walkGoalButtons[i]!, 'walkGoal');
      }
    });
  }

  if (!o.sunset) walkSurprises(g, m, cmd.ring);
  g.emit({ type: 'walked', meters: m, mode: cmd.mode, ring: cmd.ring });
}

/** Creatures, wells, trails and chime calls that appear because somebody walked. */
function walkSurprises(g: Engine, m: number, ring: Ring): void {
  const { s, c } = g;
  const S = BALANCE.spawn;
  for (const t of [...s.trails]) {
    t.metersLeft -= m;
    if (t.metersLeft > 0) continue;
    s.trails = s.trails.filter((x) => x.id !== t.id);
    g.personal({ speciesId: t.speciesId, kind: 'trail', ring: t.ring, minutes: S.trailHours * 60, prismatic: t.prismatic, size: t.size, mistShare: t.mistShare });
  }
  s.nextWalkBy -= m;
  if (s.nextWalkBy <= 0) {
    s.nextWalkBy = S.walkByEveryM * g.rng('gap').range(0.85, 1.15);
    const r = rollCreature(c, s, g.ctx, ring, g.rng('walkby'));
    g.personal({ ...r, kind: 'walkby', ring, minutes: S.walkByMinutes });
  }
  s.nextWell -= m;
  if (s.nextWell <= 0) {
    s.nextWell = BALANCE.well.walkWellEveryM;
    const n = s.nextUid++;
    s.walkWell = { id: `w${n.toString(36)}`, placeSeed: hash32(s.id, 'well', n), bornAt: g.now, expiresAt: g.now + BALANCE.well.walkWellMinutes * MINUTE };
    g.events.push({ type: 'walkwell.spawn', id: s.walkWell.id });
  }
  if (s.chime) {
    s.chime.metersToNext -= m;
    if (s.chime.metersToNext <= 0) {
      s.chime.metersToNext = s.chime.everyMeters;
      const r = rollCreature(c, s, g.ctx, ring, g.rng('chime'), s.chime.element);
      g.personal({ ...r, kind: 'called', ring, minutes: S.walkByMinutes });
    }
  }
}

function globePlace(g: Engine, cmd: Of<'globe.place'>): void {
  rollCalendar(g);
  if (!Number.isInteger(cmd.flavour) || cmd.flavour < 0 || cmd.flavour > 63) fail('invalid', 'flavour must be 0-63');
  if (cmd.flavour === g.s.flavour) return;
  g.useDaily('globe.place', 3);
  g.s.flavour = cmd.flavour;
}

// ------------------------------------------------------------------ clearing the Mist

const needOuting = (g: Engine): NonNullable<PlayerState['outing']> => {
  const o = g.s.outing;
  need(o, 'noOuting', 'Start an outing first');
  if (o.sunset) fail('sleepy', 'The Brumigos are asleep. Time for the campfire');
  return o;
};

function offerCharms(g: Engine, species: Species, count: number): ElementId[] {
  const rng = g.rng('charms');
  const soft = rng.shuffle(softSpotsOf(species.element));
  const rest = rng.shuffle(ELEMENTS.filter((e) => !soft.includes(e)));
  // one soft spot is always there; explorers may see both
  const charms = [soft[0]!, ...rest.slice(0, count - 1)];
  if (count > 3) charms[charms.length - 1] = soft[1]!;
  return rng.shuffle(charms);
}

function purifyStart(g: Engine, cmd: Of<'purify.start'>): void {
  rollCalendar(g);
  const { s, c } = g;
  if (s.encounter) fail('busy', 'You are already with a Brumigo');
  if (!WALK_MODES.includes(cmd.mode)) fail('invalid', 'Unknown mode');
  if (!s.safety.modes[cmd.mode]) fail('forbidden', 'This way of moving is switched off');
  needOuting(g);

  let met: { speciesId: SpeciesId; ring: Ring; prismatic: boolean; size: Encounter['size']; kind: Encounter['kind']; mistShare: number; stageId?: string; free: boolean };
  if (cmd.from.kind === 'wild') {
    const { slot, window, ring } = cmd.from;
    if (![0, 1, 2].includes(ring)) fail('invalid', 'Unknown ring');
    const w = spawnWindow(g.now);
    // two minutes of grace for a creature that was on the screen when the half hour ended
    const grace = window === w - 1 && g.now - w * BALANCE.spawn.windowMin * MINUTE < 2 * MINUTE;
    if (window !== w && !grace) fail('notFound', 'It has moved on');
    const claim = `s:${slot}:${window}`;
    if (s.claims[claim]) fail('alreadyClaimed', 'You already met this one');
    const spawn = wildAt(c, s, g.ctx.tz, slot, window, ring);
    need(spawn, 'notFound', 'Nobody is here');
    met = { ...spawn, kind: 'wild', mistShare: 1, free: false };
    s.claims[claim] = spawn.expiresAt + 5 * MINUTE;
  } else {
    const id = cmd.from.id;
    const p = s.personal.find((x) => x.id === id);
    need(p, 'notFound', 'It has moved on');
    met = { speciesId: p.speciesId, ring: p.ring, prismatic: p.prismatic, size: p.size, kind: p.kind, mistShare: p.mistShare ?? 1, free: p.kind === 'stage' || p.kind === 'trail', ...(p.stageId ? { stageId: p.stageId } : {}) };
    s.personal = s.personal.filter((x) => x.id !== p.id);
  }
  const species = g.species(met.speciesId);
  if (cmd.mode === 'stroll' && !s.safety.gentle && !g.ctx.sandbox && met.kind !== 'stage') {
    if (s.day.strollPurified >= BALANCE.limits.strollPurifyPerDay) fail('strollCap', 'The rest are waiting outside');
  }
  if (!met.free) {
    const cost = BALANCE.light.cost[species.rarity];
    if (s.light.current < cost) fail('notEnoughLight', 'Your lantern needs more Light');
    g.light(-cost, 'spend');
  }
  const helper = BALANCE.purify.helper[s.profile.helper];
  const mistMax = Math.round(BALANCE.purify.mist[species.rarity] * helper.mist);
  const rng = g.rng('feelings');
  const others = rng.shuffle(MOODS.filter((m) => m !== species.mood)).slice(0, BALANCE.purify.feelingChoices - 1);
  const entry = s.album[species.id] ?? { seen: 0, purified: 0, prismatic: 0 };
  entry.seen++;
  s.album[species.id] = entry;
  s.encounter = {
    id: `e${(s.nextUid++).toString(36)}`,
    speciesId: species.id,
    kind: met.kind,
    ring: met.ring,
    prismatic: met.prismatic,
    size: met.size,
    mist: Math.max(1, Math.round(mistMax * met.mistShare)),
    mistMax,
    round: 1,
    rounds: BALANCE.purify.rounds[species.rarity],
    phase: 'feel',
    feelings: rng.shuffle<MoodId>([species.mood, ...others]),
    feeling: null,
    charms: offerCharms(g, species, helper.charms),
    softHits: 0,
    bestScore: 0,
    startedAt: g.now,
    mode: cmd.mode,
    ...(met.stageId ? { stageId: met.stageId } : {}),
  };
  g.emit({ type: 'encounter.start', encounter: s.encounter });
}

const encounterOf = (g: Engine, phase: Encounter['phase']): Encounter => {
  const e = g.s.encounter;
  need(e, 'noEncounter', 'No Brumigo in front of you');
  if (e.phase !== phase) fail('notReady', `This is not the moment for that (${e.phase})`);
  return e;
};

function purifyFeeling(g: Engine, cmd: Of<'purify.feeling'>): void {
  const e = encounterOf(g, 'feel');
  if (!e.feelings.includes(cmd.guess)) fail('invalid', 'That face is not on the table');
  const mood = g.species(e.speciesId).mood;
  const right = cmd.guess === mood;
  g.s.stats.feelingsAsked++;
  if (right) {
    g.s.stats.feelingsRight++;
    e.mist = Math.max(1, e.mist - BALANCE.purify.feelingPower);
    g.xp(BALANCE.xp.feeling);
  }
  e.feeling = right ? 'right' : 'helped';
  e.phase = 'soothe';
  g.emit({ type: 'encounter.feeling', right, mood, mist: e.mist });
}

function purifyRound(g: Engine, cmd: Of<'purify.round'>): void {
  const { s } = g;
  const e = encounterOf(g, 'soothe');
  if (!e.charms.includes(cmd.charm)) fail('invalid', 'That charm is not on the table');
  const score = Math.min(1, Math.max(0, finite(cmd.score, 'score')));
  const species = g.species(e.speciesId);
  const P = BALANCE.purify;
  const effect = charmEffect(cmd.charm, species.element);
  const mastery = masteryLevel(s.charms[cmd.charm]);
  let byCharm = (P.charmPower + s.level * P.perKeeperLevel + mastery * P.perMasteryLevel) * charmMultiplier(cmd.charm, species.element);
  const buddy = buddyElement(s, g.c);
  if (buddy && charmEffect(buddy, species.element) === 'soft') byCharm += P.buddyPower;
  let byTreat = 0;
  let favouriteTreat = false;
  if (cmd.treat !== undefined) {
    if (g.item(cmd.treat).kind !== 'treat') fail('invalid', 'Only treats can be offered');
    g.take(cmd.treat);
    favouriteTreat = species.treat === cmd.treat;
    byTreat = favouriteTreat ? P.favouriteTreatPower : P.treatPower;
  }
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
  if (e.round >= e.rounds) return slip(g, e);
  e.round++;
  e.charms = offerCharms(g, species, P.helper[s.profile.helper].charms);
}

/** It wanders off. Nothing is lost: it waits at the end of a short trail with the Mist already cleared. */
function slip(g: Engine, e: Encounter): void {
  const s = g.s;
  const S = BALANCE.spawn;
  s.encounter = null;
  s.stats.slipped++;
  if (e.stageId) {
    g.personal({ speciesId: e.speciesId, kind: 'stage', ring: e.ring, minutes: S.meetDays * 24 * 60, prismatic: e.prismatic, size: e.size, mistShare: e.mist / e.mistMax, stageId: e.stageId });
  } else {
    s.trails.push({
      id: `t${(s.nextUid++).toString(36)}`,
      speciesId: e.speciesId,
      prismatic: e.prismatic,
      size: e.size,
      ring: e.ring,
      metersLeft: S.trailM,
      mistShare: e.mist / e.mistMax,
      expiresAt: g.now + S.trailHours * 60 * MINUTE,
    });
    if (s.trails.length > 5) s.trails.shift();
  }
  g.emit({ type: 'slipped', speciesId: e.speciesId, trailMeters: e.stageId ? 0 : S.trailM });
}

function purifySeal(g: Engine, cmd: Of<'purify.seal'>): void {
  const { s } = g;
  const e = encounterOf(g, 'ribbon');
  const quality = Math.min(1, Math.max(0, finite(cmd.quality, 'quality')));
  const species = g.species(e.speciesId);
  const creature = addCreature(s, {
    speciesId: species.id,
    origin: e.kind,
    realm: s.realm,
    now: g.now,
    level: Math.max(1, Math.min(levelLimit(s.level), 1 + e.ring * 2 + Math.floor(s.level / 3))),
    prismatic: e.prismatic,
    size: e.size,
    love: e.softHits * 10 + (e.feeling === 'right' ? 10 : 0),
  });
  const isNew = markAlbum(s, species.id, g.now, e.prismatic);
  s.encounter = null;
  s.lastElement = species.element;
  s.stats.purified++;
  s.stats.ribbons++;
  s.day.purified++;
  if (e.mode === 'stroll') s.day.strollPurified++;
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
  g.emit({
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
  });
  if (cmd.duet) g.emit({ type: 'together', what: 'duet' });
}

function leaveEncounter(g: Engine): void {
  const e = g.s.encounter;
  if (!e) return;
  g.s.encounter = null;
  // it waits right here for a while, with the cleared Mist still gone
  g.personal({
    speciesId: e.speciesId,
    kind: e.stageId ? 'stage' : 'trail',
    ring: e.ring,
    minutes: e.stageId ? BALANCE.spawn.meetDays * 24 * 60 : BALANCE.spawn.trailHours * 60,
    prismatic: e.prismatic,
    size: e.size,
    mistShare: Math.max(0.05, e.mist / e.mistMax),
    ...(e.stageId ? { stageId: e.stageId } : {}),
  });
}

function purifyLeave(g: Engine): void {
  need(g.s.encounter, 'noEncounter', 'No Brumigo in front of you');
  leaveEncounter(g);
}

// ------------------------------------------------------------------ wells

function wellOpen(g: Engine, cmd: Of<'well.open'>): void {
  rollCalendar(g);
  const { s, c } = g;
  const o = needOuting(g);
  const walkBy = cmd.at.kind === 'walkby';
  if (cmd.at.kind === 'walkby') {
    need(s.walkWell, 'notFound', 'The little well has gone');
    s.walkWell = null;
  } else {
    const slot = cmd.at.slot;
    if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_SLOTS || !wellAt(slot)) fail('notFound', 'There is no well here');
    const key = `w:${slot}`;
    if (s.claims[key]) fail('notReady', 'This well is filling up again');
    s.claims[key] = g.now + BALANCE.well.cooldownMin * MINUTE;
  }
  const rng = g.rng('well');
  const treats = c.items.filter((i) => i.kind === 'treat');
  const grants: Array<{ type: 'item'; id: string; qty: number } | { type: 'buttons'; amount: number }> = [];
  for (let i = 0; i < 2 && treats.length; i++) grants.push({ type: 'item', id: rng.pick(treats).id, qty: 1 });
  grants.push({ type: 'buttons', amount: rng.int(8, 16) });
  const seeds = c.items.filter((i) => i.kind === 'seed');
  if (seeds.length && rng.chance(0.12)) grants.push({ type: 'item', id: rng.weighted(seeds.map((i) => [i, i.rarity === 'common' ? 6 : i.rarity === 'uncommon' ? 3 : 1] as const)).id, qty: 1 });
  const extras = c.items.filter((i) => i.kind === 'light' || i.kind === 'glowup' || i.kind === 'chime');
  if (extras.length && rng.chance(0.1)) grants.push({ type: 'item', id: rng.pick(extras).id, qty: 1 });
  g.grant(grants, 'well');
  g.xp(BALANCE.xp.well);
  s.stats.wells++;
  o.wells++;
  g.emit({ type: 'well', walkBy, grants });
}

// ------------------------------------------------------------------ creatures

function creatureBuddy(g: Engine, cmd: Of<'creature.buddy'>): void {
  if (cmd.uid !== null) owned(g, cmd.uid);
  g.s.buddy = cmd.uid;
}

function creatureTeam(g: Engine, cmd: Of<'creature.team'>): void {
  const uids = [...new Set(cmd.uids)];
  if (uids.length > BALANCE.creature.teamSize) fail('invalid', 'A team has three friends');
  for (const uid of uids) owned(g, uid);
  g.s.team = uids;
}

function creatureFeed(g: Engine, cmd: Of<'creature.feed'>): void {
  rollCalendar(g);
  const c = owned(g, cmd.uid);
  const item = g.item(cmd.item);
  if (item.kind !== 'treat') fail('invalid', 'Only treats can be offered');
  const today = g.s.day.dayKey;
  if (c.fedDay !== today) {
    c.fedDay = today;
    c.fedCount = 0;
  }
  if ((c.fedCount ?? 0) >= BALANCE.creature.feedPerDay) fail('dailyCap', 'It is full and happy');
  g.take(cmd.item);
  c.fedCount = (c.fedCount ?? 0) + 1;
  const favourite = g.species(c.speciesId).treat === cmd.item;
  g.emit({ type: 'fed', uid: c.uid, item: cmd.item, favourite });
  g.love(c.uid, favourite ? BALANCE.creature.loveFavourite : BALANCE.creature.loveFeed);
}

function creatureLevel(g: Engine, cmd: Of<'creature.level'>): void {
  const c = owned(g, cmd.uid);
  if (c.level >= BALANCE.creature.maxLevel) fail('lifetimeCap', 'It cannot shine any brighter');
  if (c.level >= levelLimit(g.s.level)) fail('locked', 'Reach a higher keeper level first');
  const cost = levelCost(c.level);
  if (g.s.wallet.thread < cost.thread || g.s.wallet.buttons < cost.buttons) fail('notEnoughMoney', 'Not enough thread or buttons');
  g.wallet('thread', -cost.thread, 'level');
  g.wallet('buttons', -cost.buttons, 'level');
  c.level++;
  g.emit({ type: 'creature.level', uid: c.uid, level: c.level });
}

function creatureGlowUp(g: Engine, cmd: Of<'creature.glowup'>): void {
  const { s, c } = g;
  const creature = owned(g, cmd.uid);
  const check = glowUpCheck(s, creature, c, g.ctx, !!cmd.together);
  need(check, 'invalid', 'It is already exactly right');
  if (!check.ready) fail('notReady', 'Not yet');
  const from = creature.speciesId;
  g.wallet('thread', -check.glowUp.thread, 'glowup');
  if (check.glowUp.item) g.take(check.glowUp.item);
  creature.speciesId = g.species(check.glowUp.to).id;
  creature.sinceGlowUp = 0;
  s.stats.glowUps++;
  g.xp(BALANCE.xp.glowUp);
  const isNew = markAlbum(s, creature.speciesId, g.now, creature.prismatic);
  if (isNew) g.earn('buttons', BALANCE.reward.newPageButtons, 'newPage');
  g.emit({ type: 'glowup', uid: creature.uid, from, to: creature.speciesId, isNew });
  if (cmd.together) {
    s.stats.together++;
    g.emit({ type: 'together', what: 'talk' });
  }
}

function creatureRelease(g: Engine, cmd: Of<'creature.release'>): void {
  const s = g.s;
  const uids = [...new Set(cmd.uids)];
  if (!uids.length) fail('invalid', 'Choose at least one');
  if (Object.keys(s.creatures).length - uids.length < 1) fail('forbidden', 'Someone has to stay with you');
  let thread = 0;
  for (const uid of uids) {
    const c = owned(g, uid);
    if (c.favourite || s.buddy === uid || s.team.includes(uid)) fail('forbidden', 'It is too close to your heart');
    thread += BALANCE.creature.releaseThread[g.species(c.speciesId).rarity] + (c.level - 1) * 4;
    delete s.creatures[uid];
  }
  g.wallet('thread', thread, 'release');
  g.emit({ type: 'released', count: uids.length, thread });
}

function creatureRename(g: Engine, cmd: Of<'creature.rename'>): void {
  const c = owned(g, cmd.uid);
  const name = cleanPetName(cmd.nickname);
  if (name === null) fail('invalid', 'Up to 14 letters');
  if (name) c.nickname = name;
  else delete c.nickname;
}

// ------------------------------------------------------------------ garden

function potPlant(g: Engine, cmd: Of<'pot.plant'>): void {
  const { s, c } = g;
  const pot = s.pots.find((p) => p.id === cmd.pot);
  need(pot, 'notFound', 'No such pot');
  if (pot.seed) fail('busy', 'Something is already growing here');
  if (cmd.seedId) {
    const seed = s.seedBox.find((x) => x.id === cmd.seedId);
    need(seed, 'notFound', 'No such seed');
    s.seedBox = s.seedBox.filter((x) => x.id !== seed.id);
    pot.seed = { speciesId: seed.speciesId, pool: [seed.speciesId], meters: seed.meters, walked: 0, plantedAt: g.now, ...(seed.bound ? { bound: true } : {}) };
  } else {
    const item = g.item(cmd.item ?? '');
    if (item.effect.type !== 'seed') fail('invalid', 'This is not a seed');
    const effect = item.effect as Extract<typeof item.effect, { type: 'seed' }>;
    const pool = c.seedPools.find((p) => p.id === effect.pool);
    need(pool?.species.length, 'notFound', 'Empty seed');
    g.take(item.id);
    const list = pool!.species;
    pot.seed = { speciesId: g.rng('seed').pick(list), pool: [...list], meters: effect.meters, walked: 0, plantedAt: g.now };
  }
  g.emit({ type: 'pot.planted', pot: pot.id });
}

function potOpen(g: Engine, cmd: Of<'pot.open'>): void {
  const s = g.s;
  const pot = s.pots.find((p) => p.id === cmd.pot);
  need(pot, 'notFound', 'No such pot');
  const seed = pot.seed;
  need(seed, 'notReady', 'Nothing is growing here');
  if (seed.walked < seed.meters) fail('notReady', 'It still wants to walk a little');
  const prismatic = g.rng('hatch').chance(BALANCE.spawn.prismaticChance * 1.5);
  const creature = addCreature(s, { speciesId: g.species(seed.speciesId).id, origin: 'seed', realm: s.realm, now: g.now, level: Math.min(levelLimit(s.level), 3 + Math.floor(s.level / 3)), prismatic, love: 40, ...(seed.bound ? { bound: true } : {}) });
  pot.seed = null;
  const isNew = markAlbum(s, creature.speciesId, g.now, prismatic);
  s.stats.hatched++;
  g.xp(BALANCE.xp.hatch + (isNew ? BALANCE.xp.newPage : 0));
  g.emit({ type: 'hatched', creature: { ...creature }, isNew });
}

// ------------------------------------------------------------------ items

function itemUse(g: Engine, cmd: Of<'item.use'>): void {
  rollCalendar(g);
  const { s, c } = g;
  const item = g.item(cmd.item);
  if (!s.bag[item.id]) fail('notEnoughItems', `No ${item.name} left`);
  const e = item.effect;
  switch (e.type) {
    case 'treat':
    case 'seed':
    case 'glowup':
      return fail('invalid', 'This is used somewhere else');
    case 'light':
      if (s.light.current >= lightCap(s, g.now)) fail('notReady', 'Your lantern is already full');
      break;
    case 'chime':
    case 'ride':
    case 'memory':
      needOuting(g);
      break;
    default:
      break;
  }
  if (e.type === 'gate') {
    const def = currentStage(s, c);
    const p = def && stageProgress(s.realms[s.realm]!, def);
    const open = def && p && def.goals.some((o, i) => o.kind === 'walk' && (p.goals[i] ?? 0) < o.meters);
    if (!open) fail('notReady', 'This gate is already open');
  }
  g.useDaily(`item:${item.id}`, item.dailyCap);
  g.take(item.id);
  switch (e.type) {
    case 'light':
      g.light(e.amount, 'item');
      break;
    case 'chime':
      s.chime = { until: g.now + e.minutes * MINUTE, everyMeters: e.everyMeters, metersToNext: Math.min(40, e.everyMeters), ...(e.element ? { element: e.element } : {}) };
      g.events.push({ type: 'chime', until: s.chime.until });
      break;
    case 'boost': {
      const until = Math.max(g.now, ...s.boosts.filter((b) => b.stat === e.stat).map((b) => b.until)) + e.minutes * MINUTE;
      s.boosts = [...s.boosts.filter((b) => b.stat !== e.stat), { stat: e.stat, multiplier: e.multiplier, until }];
      g.events.push({ type: 'boost', stat: e.stat, until });
      break;
    }
    case 'finder':
      s.finder = { until: g.now + e.minutes * MINUTE, radiusM: e.radiusM };
      g.events.push({ type: 'boost', stat: 'finder', until: s.finder.until });
      break;
    case 'ride': {
      const r = rollCreature(c, s, g.ctx, e.ring, g.rng('ride'));
      g.personal({ ...r, kind: 'called', ring: e.ring, minutes: 60 });
      break;
    }
    case 'memory': {
      const missing = c.species.filter((x) => x.eventId && x.rarity !== 'legendary' && x.stage === 1 && !s.album[x.id]?.purified);
      const pool = missing.length ? missing : c.species.filter((x) => x.eventId && x.rarity !== 'legendary');
      if (!pool.length) fail('notReady', 'No festival memories yet');
      g.personal({ speciesId: g.rng('memory').pick(pool).id, kind: 'called', ring: 1, minutes: 60 });
      break;
    }
    case 'gate': {
      const progress = s.realms[s.realm]!;
      const def = currentStage(s, c)!;
      const p = stageProgress(progress, def);
      def.goals.forEach((o, i) => {
        if (o.kind === 'walk') p.goals[i] = o.meters;
      });
      g.events.push({ type: 'stage.progress', stage: def.id });
      g.settleStage(progress.stage);
      break;
    }
    default:
      break;
  }
}

// ------------------------------------------------------------------ quests, stages, realms

function questClaim(g: Engine, cmd: Of<'quest.claim'>): void {
  rollCalendar(g);
  const s = g.s;
  const q = allQuests(s).find((x) => x.id === cmd.id);
  need(q, 'notFound', 'This quest is not on the board');
  if (q.claimed) fail('alreadyClaimed', 'Already done');
  if (!questDone(q)) fail('notReady', 'Not finished yet');
  const def = g.c.questById.get(q.id);
  need(def, 'notFound', 'Unknown quest');
  q.claimed = true;
  g.grant(def.rewards, `quest:${q.id}`);
  g.emit({ type: 'quest.claimed', id: q.id, grants: def.rewards });
}

function questDailyBonus(g: Engine): void {
  rollCalendar(g);
  const s = g.s;
  if (s.quests.dailyBonusClaimed) fail('alreadyClaimed', 'Already done');
  const main = s.quests.daily.filter((q) => g.c.questById.get(q.id)?.tier !== 'together');
  if (!main.length || main.some((q) => !q.claimed)) fail('notReady', 'Finish the three quests first');
  s.quests.dailyBonusClaimed = true;
  g.grant([{ type: 'buttons', amount: 40 }, { type: 'thread', amount: 40 }], 'dailyBonus');
}

function stageBonus(g: Engine, cmd: Of<'stage.bonus'>): void {
  const s = g.s;
  const realm = g.c.realms.find((r) => r.stages.some((x) => x.id === cmd.stage));
  need(realm, 'notFound', 'Unknown stage');
  const def = realm.stages.find((x) => x.id === cmd.stage)!;
  const p = s.realms[realm.id]?.stages[def.id];
  need(p, 'notReady', 'Not there yet');
  if (p.bonusClaimed) fail('alreadyClaimed', 'Already done');
  if (p.stars < 3) fail('notReady', 'Collect all three stars first');
  p.bonusClaimed = true;
  g.grant(def.bonusRewards ?? [{ type: 'thread', amount: 60 }], `stageBonus:${def.id}`);
}

function realmSelect(g: Engine, cmd: Of<'realm.select'>): void {
  const p = realmOf(g, cmd.realm);
  if (!p.unlocked) fail('locked', 'This globe is still sleeping');
  if (g.s.encounter) fail('busy', 'First say goodbye to the Brumigo');
  if (g.s.realm === cmd.realm) return;
  g.s.realm = cmd.realm;
  g.emit({ type: 'realm.selected', realm: cmd.realm });
}

function matchFinish(g: Engine, cmd: Of<'match.finish'>): void {
  const { s, c } = g;
  const def = currentStage(s, c);
  need(def, 'notReady', 'No stage is open');
  if (def.id !== cmd.stage || !def.match) fail('notReady', 'This Cheer-Off is not open');
  const p = stageProgress(s.realms[s.realm]!, def);
  if (!readyForMatch(def, p)) fail('notReady', 'Finish the other goals first');
  if (!s.team.length) fail('invalid', 'Choose your team first');
  if (cmd.seed !== matchSeed(s, def.id)) fail('invalid', 'This match is out of date');
  if (!Array.isArray(cmd.actions) || cmd.actions.length > BALANCE.match.maxTurns * 3) fail('invalid', 'Too many actions');
  const result = replayMatch(soloSetup(s, def.match!, def.id), cmd.actions, c);
  s.flags[`match:${def.id}`] = (s.flags[`match:${def.id}`] ?? 0) + 1;
  matchDone(g, def.id, result.status === 'won', false);
}

function matchDone(g: Engine, stageId: string, won: boolean, together: boolean): void {
  const { s, c } = g;
  const def = currentStage(s, c)!;
  if (won) {
    s.stats.matchesWon++;
    for (const uid of s.team) g.love(uid, BALANCE.creature.loveMatch);
    if (def.match!.guardian) {
      const boss = def.match!.foes[def.match!.foes.length - 1]!;
      g.personal({ speciesId: boss.speciesId, kind: 'stage', ring: 2, minutes: BALANCE.spawn.meetDays * 24 * 60, mistShare: 0.5, stageId });
    }
  }
  g.emit({ type: 'match.result', stage: stageId, won });
  if (together) {
    s.stats.together++;
    g.emit({ type: 'together', what: 'match' });
  }
}

function sysMatch(g: Engine, cmd: Of<'sys.match'>): void {
  const def = currentStage(g.s, g.c);
  // helping somebody else's stage is thanked too
  if (!def?.match || def.id !== cmd.stage || !readyForMatch(def, stageProgress(g.s.realms[g.s.realm]!, def))) {
    g.s.stats.together++;
    g.grant([{ type: 'buttons', amount: 30 }], 'helped');
    g.emit({ type: 'together', what: 'match' });
    return;
  }
  matchDone(g, def.id, true, true);
}

function sysFamily(g: Engine, cmd: Of<'sys.family'>): void {
  if (g.s.quests.weekKey !== cmd.weekKey) return;
  for (const q of g.s.quests.weekly) {
    const before = questDone(q);
    q.others = Math.max(0, Math.floor(cmd.others));
    if (!before && questDone(q)) g.events.push({ type: 'quest.done', id: q.id });
  }
}

// ------------------------------------------------------------------ together

function talk(g: Engine, cmd: Of<'talk'>): void {
  rollCalendar(g);
  const s = g.s;
  const entry = s.album[cmd.speciesId];
  if (!entry?.purified) fail('notFound', 'You have not met this one yet');
  if (entry!.talked) fail('alreadyClaimed', 'You already talked about this one');
  entry!.talked = true;
  s.stats.together++;
  if (s.outing) s.outing.talks++;
  // talking is always welcome; only the first few of a day are rewarded
  if (s.day.talks < BALANCE.reward.talksPerDay) {
    g.earn('buttons', BALANCE.reward.talkButtons, 'talk');
    g.xp(BALANCE.xp.talk);
    const mine = Object.values(s.creatures).filter((c) => c.speciesId === cmd.speciesId);
    if (mine.length) g.love(mine.reduce((a, b) => (a.metAt >= b.metAt ? a : b)).uid, BALANCE.creature.loveTalk);
  }
  s.day.talks++;
  g.emit({ type: 'together', what: 'talk' });
}

// ------------------------------------------------------------------ shop and wardrobe

function shopBuy(g: Engine, cmd: Of<'shop.buy'>): void {
  rollCalendar(g);
  const { s, c } = g;
  const offer = c.offerById.get(cmd.offer);
  need(offer, 'notFound', 'Not on the shelf');
  if (offer.price.currency !== 'buttons') fail('parentOnly', 'Only in the family store');
  if (offer.minLevel && s.level < offer.minLevel) fail('locked', `From keeper level ${offer.minLevel}`);
  if (offer.eventId && !activeEvents(c, g.ctx).some((e) => e.id === offer.eventId)) fail('notReady', 'Only during the festival');
  const bought = s.flags[`bought:${offer.id}`] ?? 0;
  if (offer.lifetimeCap !== undefined && bought >= offer.lifetimeCap) fail('lifetimeCap', 'You already have it');
  const cosmetics = offer.grants.filter((x) => x.type === 'cosmetic');
  if (cosmetics.length === offer.grants.length && cosmetics.every((x) => s.wardrobe.owned.includes(x.id))) fail('lifetimeCap', 'You already have it');
  if (s.wallet.buttons < offer.price.amount) fail('notEnoughMoney', 'Not enough buttons');
  g.useDaily(`offer:${offer.id}`, offer.dailyCap);
  g.wallet('buttons', -offer.price.amount, `shop:${offer.id}`);
  s.flags[`bought:${offer.id}`] = bought + 1;
  g.grant(offer.grants, `shop:${offer.id}`);
  g.emit({ type: 'bought', offer: offer.id, grants: offer.grants });
}

function sysPurchase(g: Engine, cmd: Of<'sys.purchase'>): void {
  const offer = g.c.offerById.get(cmd.offer);
  need(offer, 'notFound', 'Unknown offer');
  g.s.flags[`bought:${offer.id}`] = (g.s.flags[`bought:${offer.id}`] ?? 0) + 1;
  g.grant(offer.grants, `store:${cmd.orderId}`, true);
  g.emit({ type: 'bought', offer: offer.id, grants: offer.grants });
}

/** Takes back what a refunded order gave, as far as it is still there. Never goes below zero. */
function sysRevoke(g: Engine, cmd: Of<'sys.revoke'>): void {
  const s = g.s;
  for (const x of cmd.grants) {
    switch (x.type) {
      case 'item': {
        const have = s.bag[x.id] ?? 0;
        if (have > 0) g.take(x.id, Math.min(have, x.qty));
        break;
      }
      case 'cosmetic':
        s.wardrobe.owned = s.wardrobe.owned.filter((id) => id !== x.id);
        for (const slot of COSMETIC_SLOTS) if (s.wardrobe.equipped[slot] === x.id) delete s.wardrobe.equipped[slot];
        break;
      case 'seed': {
        const i = s.seedBox.findIndex((b) => b.bound && b.speciesId === x.speciesId);
        if (i >= 0) s.seedBox.splice(i, 1);
        break;
      }
      case 'pass':
        s.passUntil = Math.max(0, s.passUntil - x.days * DAY);
        break;
      default:
        break;
    }
  }
}

function wardrobeEquip(g: Engine, cmd: Of<'wardrobe.equip'>): void {
  const w = g.s.wardrobe;
  if (!COSMETIC_SLOTS.includes(cmd.slot)) fail('invalid', 'Unknown slot');
  if (cmd.id === null) {
    delete w.equipped[cmd.slot];
    return;
  }
  const def = g.c.cosmeticById.get(cmd.id);
  need(def, 'notFound', 'Unknown item');
  if (def.slot !== cmd.slot) fail('invalid', 'It does not go there');
  if (!w.owned.includes(cmd.id)) fail('locked', 'Not in your wardrobe yet');
  w.equipped[cmd.slot] = cmd.id;
}

// ------------------------------------------------------------------ profile and settings

function profileUpdate(g: Engine, cmd: Of<'profile.update'>): void {
  const p = g.s.profile;
  const { nickname, avatar, locale, helper, ageBand } = cmd.patch;
  if (nickname !== undefined) {
    if (!isNickname(nickname)) fail('invalid', 'Choose one of the offered names');
    p.nickname = nickname;
  }
  if (avatar) p.avatar = { ...p.avatar, ...avatar };
  if (locale !== undefined) {
    if (!/^[a-z]{2}(-[A-Z]{2})?$/.test(locale)) fail('invalid', 'Unknown language');
    p.locale = locale;
  }
  if (helper !== undefined) {
    if (!['little', 'classic', 'explorer'].includes(helper)) fail('invalid', 'Unknown helper mode');
    p.helper = helper;
  }
  if (ageBand !== undefined && ageBand !== p.ageBand) {
    // a guest device may set it once before playing; later only a grown-up can
    if (!g.ctx.parent && !(g.s.guest && !g.s.flags['onboarded'])) fail('parentOnly', 'Ask your grown-up');
    if (!AGE_BANDS.includes(ageBand)) fail('invalid', 'Unknown age');
    p.ageBand = ageBand;
    g.s.safety = { ...defaultSafety(ageBand), radiusM: g.s.safety.radiusM };
  }
}

function starterChoose(g: Engine, cmd: Of<'starter.choose'>): void {
  const { s, c } = g;
  if (s.flags['starter']) fail('alreadyClaimed', 'You already have your first friend');
  if (!c.starters.includes(cmd.speciesId)) fail('invalid', 'Not one of the first friends');
  s.flags['starter'] = g.now;
  const creature = addCreature(s, { speciesId: cmd.speciesId, origin: 'starter', realm: s.realm, now: g.now, level: 3, love: 60, bound: true });
  s.buddy = creature.uid;
  const isNew = markAlbum(s, cmd.speciesId, g.now, false);
  g.emit({ type: 'creature.joined', creature: { ...creature }, isNew, reason: 'starter' });
}

/** Free markers for tutorials and seen dialogs. Reserved names belong to the rules. */
function setFlag(g: Engine, cmd: Of<'flag'>): void {
  if (!/^(seen|tip|onboarded|ui)([.:-][\w.:-]{1,60})?$/.test(cmd.key)) fail('forbidden', 'Reserved marker');
  if (Object.keys(g.s.flags).length > 2000) fail('invalid', 'Too many markers');
  g.s.flags[cmd.key] = finite(cmd.value, 'value');
}

function safetyUpdate(g: Engine, cmd: Of<'safety.update'>): void {
  if (!g.ctx.parent) fail('parentOnly', 'Ask your grown-up');
  const s = g.s;
  const merged = clampSafety({ ...s.safety, ...cmd.patch, modes: { ...s.safety.modes, ...cmd.patch.modes } });
  // live GPS is for grown-ups only: store rules and our own promise
  if (s.profile.ageBand !== 'adult') merged.modes.gps = false;
  if (!merged.modes.steps && !merged.modes.gps) merged.modes.stroll = true;
  s.safety = merged;
}

// ------------------------------------------------------------------ trades

function sysTrade(g: Engine, cmd: Of<'sys.trade'>): void {
  const s = g.s;
  const mine = owned(g, cmd.giveUid);
  if (mine.bound) fail('forbidden', 'This one cannot be traded');
  const gave = mine.speciesId;
  delete s.creatures[mine.uid];
  s.team = s.team.filter((u) => u !== mine.uid);
  if (s.buddy === mine.uid) s.buddy = null;
  const r = cmd.receive;
  const creature = addCreature(s, {
    speciesId: g.species(r.speciesId).id,
    origin: 'trade',
    realm: r.metRealm,
    now: g.now,
    level: Math.min(r.level, levelLimit(s.level)),
    prismatic: r.prismatic,
    size: r.size,
    love: Math.min(r.love, BALANCE.creature.hearts[0]!),
  });
  const isNew = markAlbum(s, creature.speciesId, g.now, creature.prismatic);
  s.stats.trades++;
  g.emit({ type: 'creature.joined', creature: { ...creature }, isNew, reason: 'trade' });
  g.emit({ type: 'trade.done', gave, got: creature.speciesId });
}

// ------------------------------------------------------------------ small read helpers for screens

/** Festival boards that are open now, with their quests. */
export function openFestivals(state: PlayerState, ctx: Ctx): Array<{ eventId: string; run: string }> {
  return activeEvents(ctx.content, ctx).map((e) => ({ eventId: e.id, run: eventRun(e, ctx) }));
}

export { heartsOf, newRealmProgress };
