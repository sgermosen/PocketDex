/**
 * Which creature waits where. Wild creatures are derived from
 *   seed of the day (server, per family) + slot (opaque cell number) + half-hour window + ring
 * so the server can check every encounter without ever knowing a place, and a modified app cannot
 * invent creatures. All functions are pure.
 */
import type { ElementId, EventId, Rarity, RealmId, Ring, SpeciesId } from './ids.ts';
import type { EventDef, GameContent, RealmDef, Species } from './content-types.ts';
import type { PlayerState, SizeClass } from './state.ts';
import type { Clock } from './time.ts';
import { RARITIES } from './ids.ts';
import { BALANCE } from './balance.ts';
import { activeEvents } from './calendar.ts';
import { Rng, hash01, hash32 } from './rng.ts';
import { HOUR, MINUTE, dayKey, daypart, minuteOfDay } from './time.ts';

export const WINDOW_MS = BALANCE.spawn.windowMin * MINUTE;
export const spawnWindow = (now: number): number => Math.floor(now / WINDOW_MS);
export const windowStart = (window: number): number => window * WINDOW_MS;
export const windowEnd = (window: number): number => (window + 1) * WINDOW_MS;

/** Largest slot number that exists in a globe of the biggest size, with some air. */
export const MAX_SLOTS = 4096;

/** The parts of the player state that decide what appears. */
export type SpawnView = Pick<PlayerState, 'seeds' | 'realm' | 'realms' | 'flavour' | 'echo'>;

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

/** Three species of a realm that are more common in this neighbourhood. */
export function regionStars(content: GameContent, realm: RealmId, flavour: number): SpeciesId[] {
  const pool = (content.wildByRealm.get(realm) ?? []).filter((s) => s.rarity !== 'legendary' && s.stage === 1);
  return new Rng(hash32('stars', realm, flavour)).shuffle(pool).slice(0, BALANCE.spawn.regionStars).map((s) => s.id);
}

/** Tide of the "tide" rule: true = high water. Changes every hour. */
export const isHighTide = (now: number): boolean => Math.floor(now / HOUR) % 2 === 0;
const HIGH_TIDE: readonly ElementId[] = ['splash', 'breeze'];

/** The lucky hour of the "carnival" rule, 0-23 local time between 10:00 and 18:59. */
export const carnivalHour = (dayKeyValue: string): number => 10 + Math.floor(hash01('carnival', dayKeyValue) * 9);
export const isCarnivalHour = (clock: Clock): boolean =>
  Math.floor(minuteOfDay(clock) / 60) === carnivalHour(dayKey(clock));

const weightInPool = (s: Species, ring: Ring, clock: Clock, view: SpawnView, realm: RealmDef | undefined, stars: SpeciesId[]): number => {
  const b = BALANCE.spawn;
  let w: number = b.stageFactor[s.stage];
  if (s.ring !== ring) w *= b.awayFactor;
  if (s.daypart && s.daypart !== daypart(clock)) w *= b.offHoursFactor;
  if (stars.includes(s.id)) w *= b.regionStarFactor;
  if (realm?.rule === 'echo' && view.echo?.element === s.element) w *= b.echoFactor;
  if (realm?.rule === 'tide' && HIGH_TIDE.includes(s.element) === isHighTide(clock.now)) w *= b.tideFactor;
  return w;
};

export interface SpawnTableRow {
  species: Species;
  /** Share of all spawns of this pool, 0-1. */
  share: number;
}

/**
 * Exact chances for a ring. Used to pick creatures, for the "Who is around?" forecast and by the
 * simulator. Rarity is picked first, then a species of that rarity.
 */
export function spawnTable(content: GameContent, view: SpawnView, clock: Clock, ring: Ring, pool: Species[]): SpawnTableRow[] {
  const realm = content.realmById.get(view.realm);
  const stars = regionStars(content, view.realm, view.flavour);
  const cleared = view.realms[view.realm]?.cleared ?? false;
  const byRarity = new Map<Rarity, Array<{ s: Species; w: number }>>();
  for (const s of pool) {
    const w = weightInPool(s, ring, clock, view, realm, stars);
    const list = byRarity.get(s.rarity) ?? [];
    list.push({ s, w });
    byRarity.set(s.rarity, list);
  }
  const night = realm?.rule === 'moonlight' && (daypart(clock) === 'night' || daypart(clock) === 'dusk');
  const rarityWeight = (r: Rarity): number => {
    if (!byRarity.has(r)) return 0;
    if (r === 'legendary') return cleared ? BALANCE.spawn.legendAfterClear[ring] : 0;
    const base = BALANCE.spawn.weights[ring][r];
    return night && (r === 'rare' || r === 'epic') ? base * BALANCE.spawn.moonlightFactor : base;
  };
  const total = RARITIES.reduce((n, r) => n + rarityWeight(r), 0);
  const rows: SpawnTableRow[] = [];
  if (total <= 0) return rows;
  for (const r of RARITIES) {
    const list = byRarity.get(r);
    const rw = rarityWeight(r);
    if (!list || rw <= 0) continue;
    const sum = list.reduce((n, x) => n + x.w, 0);
    if (sum <= 0) continue;
    for (const { s, w } of list) rows.push({ species: s, share: (rw / total) * (w / sum) });
  }
  return rows;
}

const pickFrom = (rows: SpawnTableRow[], rng: Rng): Species =>
  rng.weighted(rows.map((r) => [r.species, r.share] as const));

function festivalOf(content: GameContent, clock: Clock, rng: Rng): EventDef | null {
  for (const event of activeEvents(content, clock)) if (rng.chance(event.spawnShare)) return event;
  return null;
}

const festivalPool = (content: GameContent, event: EventDef): Species[] =>
  event.species
    .map((id) => content.speciesById.get(id))
    .filter((s): s is Species => !!s && s.rarity !== 'legendary' && !content.live.disabledSpecies.includes(s.id));

const rollSize = (rng: Rng): SizeClass => {
  const { tiny, big } = BALANCE.spawn.sizeChance;
  const roll = rng.next();
  return roll < tiny ? 'tiny' : roll < tiny + big ? 'big' : 'normal';
};

/** Species, colours and size for one spawn of this ring. */
export function rollCreature(
  content: GameContent,
  view: SpawnView,
  clock: Clock,
  ring: Ring,
  rng: Rng,
  element?: ElementId,
): { speciesId: SpeciesId; prismatic: boolean; size: SizeClass; eventId?: EventId } {
  const event = element ? null : festivalOf(content, clock, rng);
  let pool = event ? festivalPool(content, event) : (content.wildByRealm.get(view.realm) ?? []);
  if (element) {
    const only = pool.filter((s) => s.element === element);
    if (only.length) pool = only;
  }
  let rows = spawnTable(content, view, clock, ring, pool);
  if (!rows.length) rows = pool.filter((s) => s.rarity !== 'legendary').map((species) => ({ species, share: 1 }));
  const species = pickFrom(rows, rng);
  const carnival = content.realmById.get(view.realm)?.rule === 'carnival' && isCarnivalHour(clock);
  const prismatic = rng.chance(BALANCE.spawn.prismaticChance * (carnival ? BALANCE.spawn.carnivalPrismatic : 1));
  return { speciesId: species.id, prismatic, size: rollSize(rng), ...(event ? { eventId: event.id } : {}) };
}

/** The creature of one map cell in one half-hour window, or null when the cell is empty. */
export function wildAt(content: GameContent, view: SpawnView, tz: number, slot: number, window: number, ring: Ring): WildSpawn | null {
  if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_SLOTS) return null;
  const clock: Clock = { now: windowStart(window), tz };
  const seed = view.seeds[dayKey(clock)];
  if (seed === undefined) return null;
  const rng = new Rng(hash32(seed, 'wild', slot, window));
  if (!rng.chance(Math.min(0.95, BALANCE.spawn.activeShare * content.live.multipliers.spawn))) return null;
  const echo = view.echo?.window === window ? view.echo : undefined;
  const rolled = rollCreature(content, { ...view, ...(echo ? { echo } : { echo: undefined }) } as SpawnView, clock, ring, rng);
  return { ...rolled, ring, slot, window, expiresAt: windowEnd(window) };
}

/** Is there a well in this cell? Wells keep their place; only the family's globe decides. */
export const wellAt = (slot: number): boolean => hash01('well', slot) < BALANCE.well.activeShare;

/** "Who is around?" The most likely creatures of each ring right now. */
export function forecast(content: GameContent, view: SpawnView, clock: Clock, ring: Ring, count = 6): SpawnTableRow[] {
  const pool = content.wildByRealm.get(view.realm) ?? [];
  const events = activeEvents(content, clock);
  const festival = events.flatMap((e) => festivalPool(content, e).map((species) => ({ species, share: e.spawnShare / e.species.length })));
  const rows = spawnTable(content, view, clock, ring, pool);
  return [...rows, ...festival].sort((a, b) => b.share - a.share).slice(0, count);
}
