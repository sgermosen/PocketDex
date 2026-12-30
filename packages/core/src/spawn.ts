/**
 * Which creature waits where. Wild creatures are derived from
 *   seed of the day (server, per family) + slot (opaque cell number) + half-hour window + ring
 * so the server can check every encounter without ever knowing a place, and a modified app cannot
 * invent creatures. All functions are pure.
 */

import { BALANCE } from './balance.ts';
import { activeEvents } from './calendar.ts';
import type { EventDef, GameContent, RealmDef, Species } from './content-types.ts';
import type { ElementId, EventId, Rarity, RealmId, Ring, SpeciesId } from './ids.ts';
import { RARITIES } from './ids.ts';
import { hash01, hash32, Rng } from './rng.ts';
import type { PlayerState, SizeClass, SpawnKind } from './state.ts';
import type { Clock } from './time.ts';
import { clockOfDay, dayKey, daypart, HOUR, MINUTE, minuteOfDay } from './time.ts';

export const WINDOW_MS = BALANCE.spawn.windowMin * MINUTE;
export const spawnWindow = (now: number): number => Math.floor(now / WINDOW_MS);
export const windowStart = (window: number): number => window * WINDOW_MS;
export const windowEnd = (window: number): number => (window + 1) * WINDOW_MS;

/** Largest slot number that exists in a globe of the biggest size, with some air. */
export const MAX_SLOTS = 4096;

/** The parts of the player state that decide what appears. */
export type SpawnView = Pick<PlayerState, 'seeds' | 'realm' | 'realms' | 'flavour' | 'echoes'>;

export interface WildSpawn {
  speciesId: SpeciesId;
  ring: Ring;
  prismatic: boolean;
  size: SizeClass;
  slot: number;
  window: number;
  expiresAt: number;
  eventId?: EventId;
}

/** Needs no Light to be greeted: a gift, or somebody whose Light was paid the first time they met. */
export const isFree = (kind: SpawnKind): boolean => kind === 'stage' || kind === 'trail';

const isLegend = (s: Species): boolean => s.rarity === 'legendary';

/** The legend that walks the edge of a globe once its guardian is free. */
export const legendOf = (content: GameContent, realm: RealmId): Species | undefined =>
  content.wildByRealm.get(realm)?.find(isLegend);

/** Three species of a realm that are more common in this neighbourhood. */
export function regionStars(content: GameContent, realm: RealmId, flavour: number): SpeciesId[] {
  const pool = (content.wildByRealm.get(realm) ?? []).filter((s) => !isLegend(s) && s.stage === 1);
  return new Rng(hash32('stars', realm, flavour))
    .order(pool, (s) => s.id)
    .slice(0, BALANCE.spawn.regionStars)
    .map((s) => s.id);
}

/** Tide of the "tide" rule: true = high water. Changes every hour. */
export const isHighTide = (now: number): boolean => Math.floor(now / HOUR) % 2 === 0;
const HIGH_TIDE: readonly ElementId[] = ['splash', 'breeze'];

/** The lucky hour of the "carnival" rule, 0-23 local time between 10:00 and 18:59. */
export const carnivalHour = (dayKeyValue: string): number => 10 + Math.floor(hash01('carnival', dayKeyValue) * 9);
export const isCarnivalHour = (clock: Clock): boolean =>
  Math.floor(minuteOfDay(clock) / 60) === carnivalHour(dayKey(clock));

/**
 * The element that the "echo" rule favours in a window: the last one that was helped before it began. Nobody
 * changes while a family looks at the map, and the creature of the window that just ended stays who it was.
 */
export const echoIn = (view: SpawnView, window: number): ElementId | undefined =>
  view.echoes?.filter((e) => e.window < window).at(-1)?.element;

export interface SpawnTableRow {
  species: Species;
  /** Share of all spawns of this pool, 0-1. */
  share: number;
}

/**
 * Exact chances for a ring. Used to pick creatures, for the "Who is around?" forecast and by the
 * simulator. Rarity is picked first, then a species of that rarity.
 */
export function spawnTable(
  content: GameContent,
  view: SpawnView,
  clock: Clock,
  ring: Ring,
  pool: readonly Species[],
): SpawnTableRow[] {
  const b = BALANCE.spawn;
  const realm: RealmDef | undefined = content.realmById.get(view.realm);
  const cleared = view.realms[view.realm]?.cleared ?? false;
  const stars = regionStars(content, view.realm, view.flavour);
  const part = daypart(clock);
  const highTide = isHighTide(clock.now);
  const echo = realm?.rule === 'echo' ? echoIn(view, spawnWindow(clock.now)) : undefined;

  const weightOf = (s: Species): number => {
    let w: number = b.stageFactor[s.stage];
    if (s.ring !== ring) w *= b.awayFactor;
    if (s.daypart && s.daypart !== part) w *= b.offHoursFactor;
    if (stars.includes(s.id)) w *= b.regionStarFactor;
    if (echo === s.element) w *= b.echoFactor;
    if (realm?.rule === 'tide' && HIGH_TIDE.includes(s.element) === highTide) w *= b.tideFactor;
    return w;
  };
  const night = realm?.rule === 'moonlight' && (part === 'night' || part === 'dusk');
  const rarityWeight = (r: Rarity): number => {
    if (r === 'legendary') return cleared ? b.legendAfterClear[ring] : 0;
    return b.weights[ring][r] * (night && (r === 'rare' || r === 'epic') ? b.moonlightFactor : 1);
  };

  const groups = RARITIES.map((r) => {
    const list = pool.filter((s) => s.rarity === r).map((species) => ({ species, w: weightOf(species) }));
    return { list, weight: list.length ? rarityWeight(r) : 0, sum: list.reduce((n, x) => n + x.w, 0) };
  }).filter((x) => x.weight > 0 && x.sum > 0);
  const total = groups.reduce((n, x) => n + x.weight, 0);
  return groups.flatMap((x) => x.list.map(({ species, w }) => ({ species, share: (x.weight / total) * (w / x.sum) })));
}

const festivalPool = (content: GameContent, event: EventDef): Species[] =>
  event.species
    .map((id) => content.speciesById.get(id))
    .filter((s): s is Species => !!s && !isLegend(s) && !content.live.disabledSpecies.includes(s.id));

/** Festivals that bring creatures right now, with who may come. */
const festivalPools = (content: GameContent, clock: Clock): Array<{ event: EventDef; pool: Species[] }> =>
  activeEvents(content, clock)
    .map((event) => ({ event, pool: festivalPool(content, event) }))
    .filter((x) => x.pool.length > 0);

const rollSize = (rng: Rng): SizeClass => {
  const { tiny, big } = BALANCE.spawn.sizeChance;
  const roll = rng.next();
  return roll < tiny ? 'tiny' : roll < tiny + big ? 'big' : 'normal';
};

export interface RolledCreature {
  speciesId: SpeciesId;
  prismatic: boolean;
  size: SizeClass;
  eventId?: EventId;
}

/** Species, colours and size for one spawn of this ring. null when nobody lives here (all switched off). */
export function rollCreature(
  content: GameContent,
  view: SpawnView,
  clock: Clock,
  ring: Ring,
  rng: Rng,
  element?: ElementId,
): RolledCreature | null {
  // each question has its own dice, so that one more festival does not change the size and the colours of everybody
  const seed = rng.int(0, 0xffffffff);
  const dice = (question: string): Rng => new Rng(hash32(seed, question));
  const festival = element
    ? undefined
    : festivalPools(content, clock).find(({ event }) => dice(`festival:${event.id}`).chance(event.spawnShare));
  let pool: readonly Species[] = festival?.pool ?? content.wildByRealm.get(view.realm) ?? [];
  if (element) {
    const only = pool.filter((s) => s.element === element && !isLegend(s));
    if (only.length) pool = only;
  }
  const rows = spawnTable(content, view, clock, ring, pool);
  if (!rows.length) return null;
  const shareOf = (rarity: Rarity): number =>
    rows.reduce((sum, r) => sum + (r.species.rarity === rarity ? r.share : 0), 0);
  const rarity = dice('rarity').choose(RARITIES, String, shareOf);
  const { species } = dice('species').choose(
    rows.filter((r) => r.species.rarity === rarity),
    (r) => r.species.id,
    (r) => r.share,
  );
  const carnival = content.realmById.get(view.realm)?.rule === 'carnival' && isCarnivalHour(clock);
  const prismaticChance = BALANCE.spawn.prismaticChance * (carnival ? BALANCE.spawn.carnivalPrismatic : 1);
  return {
    speciesId: species.id,
    prismatic: dice('prismatic').chance(prismaticChance),
    size: rollSize(dice('size')),
    ...(festival ? { eventId: festival.event.id } : {}),
  };
}

/** The creature of one map cell in one half-hour window, or null when the cell is empty. */
export function wildAt(
  content: GameContent,
  view: SpawnView,
  tz: number,
  slot: number,
  window: number,
  ring: Ring,
): WildSpawn | null {
  if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_SLOTS || !Number.isInteger(window)) return null;
  const clock: Clock = { now: windowStart(window), tz };
  const day = dayKey(clock);
  if (!Object.hasOwn(view.seeds, day)) return null;
  const rng = new Rng(hash32(view.seeds[day]!, 'wild', slot, window));
  if (!rng.chance(Math.min(0.95, BALANCE.spawn.activeShare * content.live.multipliers.spawn))) return null;
  const rolled = rollCreature(content, view, clock, ring, rng);
  return rolled && { ...rolled, ring, slot, window, expiresAt: windowEnd(window) };
}

/** Is there a well in this cell? Wells keep their place; only the family's globe decides. */
export const wellAt = (slot: number): boolean => hash01('well', slot) < BALANCE.well.activeShare;

/** Everybody who can turn up in a ring right now, festival guests included. The shares add up to 1. */
export function chancesNow(content: GameContent, view: SpawnView, clock: Clock, ring: Ring): SpawnTableRow[] {
  let left = 1;
  const rows: SpawnTableRow[] = [];
  const add = (pool: readonly Species[], share: number): void => {
    for (const r of spawnTable(content, view, clock, ring, pool))
      rows.push({ species: r.species, share: r.share * share });
  };
  for (const { event, pool } of festivalPools(content, clock)) {
    add(pool, left * event.spawnShare);
    left *= 1 - event.spawnShare;
  }
  add(content.wildByRealm.get(view.realm) ?? [], left);
  return rows;
}

/** "Who is around?" The most likely creatures of each ring right now. */
export const forecast = (content: GameContent, view: SpawnView, clock: Clock, ring: Ring, count = 6): SpawnTableRow[] =>
  chancesNow(content, view, clock, ring)
    .sort((a, b) => b.share - a.share)
    .slice(0, count);

/** The family has seen all of it today, name and colours, and has said: this one shall come. */
export const isPicked = ({ day }: Pick<PlayerState, 'day'>, id: SpeciesId): boolean =>
  (day.uses[`guest:${id}`] ?? 0) > 0;

/**
 * The visitors that a Cloud Ride can bring today. They are known and shown before a ride is used, and the player
 * chooses one: something that can be bought never depends on luck. The list stays the same from morning to evening;
 * whoever has come makes room for the next one.
 */
export function rideGuests(content: GameContent, state: PlayerState, clock: Clock, ring: Ring): SpeciesId[] {
  const day = state.day.dayKey || dayKey(clock);
  const { rideGuests: places, shortcutsPerDay } = BALANCE.limits;
  const rows = chancesNow(content, { ...state, echoes: undefined }, clockOfDay(day), ring).filter(
    (r) => !isLegend(r.species) && r.species.stage === 1,
  );
  const queue = new Rng(hash32(state.id, 'ride', day, state.realm)).order(
    rows,
    (r) => r.species.id,
    (r) => r.share,
  );
  // a festival can invite somebody who lives in this globe anyway
  return [...new Set(queue.map((r) => r.species.id))]
    .slice(0, places + shortcutsPerDay)
    .filter((id) => !isPicked(state, id))
    .slice(0, places);
}
