/** Who can be met around the player right now, and which wells are there. */

import type { Clock, GameContent, PlayerState, Vec2, WildSpawn } from '@game/core';
import { BALANCE, dayKey, distance, echoIn, hash32, Rng, ringOf, spawnWindow, wildAt, windowStart } from '@game/core';
import { hypot } from './geometry/lines.ts';
import { groundOf } from './map/ground.ts';
import { placeAround, toPublicGround } from './map/personal.ts';
import { placesNear } from './map/places.ts';
import type { GlobeMap, Neighbour, Place, WellPlace } from './types.ts';

/** Under the snow you see somebody only from here. */
const SNOW_REVEAL_M = 60;
const DRIFT_M = [3, 8] as const;
/** A creature on the cell of a well stands beside it. */
const BESIDE_WELL_M = [4, 6] as const;
/** Personal creatures that the player has left behind this far come after them. */
const LOST_M = 90;
const REMEMBERED = 96;

interface Waiting {
  spawn: WildSpawn;
  pos: Vec2;
  windy: boolean;
}

/** What the map remembers between two calls, so that nobody jumps around while the player walks. */
interface Memory {
  /** Places of personal creatures and walk-by wells. */
  personal: Map<string, Vec2>;
  /** Everybody of the last windows and players: finding out who lives in a cell is slow. */
  wild: Array<{ content: GameContent; key: string; cells: Map<number, Waiting | null> }>;
  /** Already dug out of the snow. */
  revealed: Map<string, true>;
}

const memories = new WeakMap<GlobeMap, Memory>();

function memoryOf(map: GlobeMap): Memory {
  let memory = memories.get(map);
  if (!memory) {
    memory = { personal: new Map(), wild: [], revealed: new Map() };
    memories.set(map, memory);
  }
  return memory;
}

function remember<T>(store: Map<string, T>, key: string, value: T): void {
  store.delete(key);
  store.set(key, value);
  if (store.size > REMEMBERED) store.delete(store.keys().next().value!);
}

/** A seeded spot a few metres beside the place of a cell. The wind blows nobody over a fence. */
function beside(map: GlobeMap, place: Place, seed: number, [near, far]: readonly [number, number]): Vec2 | null {
  const ground = groundOf(map);
  const rng = new Rng(seed);
  // a square or a playground has no outline on the map: whoever waits there stays close to its middle
  const openSpot = !ground.isPublic(place.pos.x, place.pos.y);
  for (let i = 0; i < 24; i++) {
    const angle = rng.next() * Math.PI * 2;
    const d = rng.range(near, far);
    const wish = { x: place.pos.x + Math.cos(angle) * d, y: place.pos.y + Math.sin(angle) * d };
    const spot = openSpot || ground.isPublic(wish.x, wish.y) ? wish : toPublicGround(ground, wish.x, wish.y);
    if (!spot) continue;
    const { x, y } = spot;
    const away = distance(spot, place.pos);
    if (away < near || away > far) continue;
    if (ground.standable(x, y) && !ground.onRoad((x + place.pos.x) / 2, (y + place.pos.y) / 2, 0)) return { x, y };
  }
  return null;
}

/** Everything about a player that decides who waits where in this window. */
function cellsOf(
  map: GlobeMap,
  state: PlayerState,
  content: GameContent,
  clock: Clock,
  window: number,
): Map<number, Waiting | null> {
  const day = dayKey({ now: windowStart(window), tz: clock.tz });
  const key = [
    window,
    clock.tz,
    state.seeds[day],
    state.realm,
    state.realms[state.realm]?.cleared,
    state.flavour,
    echoIn(state, window),
  ].join();
  const { wild } = memoryOf(map);
  let entry = wild.find((e) => e.key === key && e.content === content);
  if (!entry) {
    entry = { content, key, cells: new Map() };
    wild.unshift(entry);
    wild.length = Math.min(wild.length, 4);
  }
  return entry.cells;
}

function waitingAt(
  map: GlobeMap,
  state: PlayerState,
  content: GameContent,
  clock: Clock,
  window: number,
  place: Place,
): Waiting | null {
  const spawn = wildAt(content, state, clock.tz, place.slot, window, place.ring);
  if (!spawn) return null;
  const drifting = content.realmById.get(state.realm)?.rule === 'windy';
  const drifted = drifting ? beside(map, place, hash32('wind', place.slot, window), DRIFT_M) : null;
  if (drifted) return { spawn, pos: drifted, windy: true };
  const pos = place.well ? beside(map, place, hash32('beside', place.slot), BESIDE_WELL_M) : null;
  return { spawn, pos: pos ?? place.pos, windy: false };
}

/** The remembered place of a personal thing, or a new one close to the player. */
function personalPos(map: GlobeMap, key: string, player: Vec2, placeSeed: number, taken: () => Vec2[]): Vec2 {
  const { personal } = memoryOf(map);
  const old = personal.get(key);
  if (old && distance(old, player) <= LOST_M) return old;
  // left behind once: another seed, or it would wait behind the same house again
  const seed = old ? hash32(placeSeed, Math.round(player.x / 10), Math.round(player.y / 10)) : placeSeed;
  const pos = placeAround(map, player, seed, taken());
  remember(personal, key, pos);
  return pos;
}

/** Wild creatures that were not met yet and personal ones, the closest first. */
export function neighbours(
  map: GlobeMap,
  state: PlayerState,
  content: GameContent,
  clock: Clock,
  player: Vec2,
  viewM?: number,
): Neighbour[] {
  const finder = state.finder && state.finder.until > clock.now ? state.finder.radiusM : 0;
  const view = viewM ?? Math.max(BALANCE.reach.sightM, finder);
  const window = spawnWindow(clock.now);
  const snow = content.realmById.get(state.realm)?.rule === 'snowfall' && !finder;
  const { personal, revealed } = memoryOf(map);
  const cells = cellsOf(map, state, content, clock, window);
  const found: Array<{ d: number; who: Neighbour }> = [];

  for (const place of placesNear(map, player, view + DRIFT_M[1])) {
    const { slot, ring } = place;
    let here = cells.get(slot);
    if (here === undefined) {
      here = waitingAt(map, state, content, clock, window, place);
      cells.set(slot, here);
    }
    const key = `w:${slot}:${window}`;
    if (!here || state.claims[`s:${slot}:${window}`] !== undefined) continue;
    const d = distance(here.pos, player);
    if (d > view) continue;
    if (snow && d <= SNOW_REVEAL_M) remember(revealed, key, true);
    const { spawn, pos, windy } = here;
    found.push({
      d,
      who: {
        key,
        pos,
        ring,
        from: { kind: 'wild', slot, window, ring },
        spawn,
        endsAt: spawn.expiresAt,
        hidden: snow && !revealed.has(key),
        windy,
      },
    });
  }

  const present = state.personal.filter((p) => p.expiresAt > clock.now);
  for (const spawn of present) {
    const key = `p:${spawn.id}`;
    const memoryKey = `${key}:${spawn.placeSeed}`;
    const pos = personalPos(map, memoryKey, player, spawn.placeSeed, () => [
      ...found.filter((f) => f.d < LOST_M).map((f) => f.who.pos),
      ...placesNear(map, player, LOST_M)
        .filter((p) => p.well)
        .map((p) => p.pos),
      ...[...personal].flatMap(([k, p]) => (k === memoryKey ? [] : [p])),
    ]);
    const ring = ringOf(hypot(pos.x, pos.y), map.radiusM);
    found.push({
      d: distance(pos, player),
      who: {
        key,
        pos,
        ring,
        from: { kind: 'personal', id: spawn.id },
        spawn,
        endsAt: spawn.expiresAt,
        hidden: false,
        windy: false,
      },
    });
  }
  return found.sort((a, b) => a.d - b.d).map((f) => f.who);
}

/** Wells of the map and the little one that has come along, the closest first. */
export function wellsNear(
  map: GlobeMap,
  state: PlayerState,
  now: number,
  player: Vec2,
  viewM: number = BALANCE.reach.sightM,
): WellPlace[] {
  const found: WellPlace[] = [];
  for (const { slot, pos, well, spot } of placesNear(map, player, viewM)) {
    if (!well) continue;
    const rests = state.claims[`w:${slot}`] ?? 0;
    found.push({
      key: `well:${slot}`,
      pos,
      at: { kind: 'map', slot },
      ...(spot ? { spot } : {}),
      ...(rests > now ? { restsUntil: rests } : {}),
    });
  }
  const { walkWell } = state;
  if (walkWell && walkWell.expiresAt > now) {
    const key = `well:${walkWell.id}`;
    const memoryKey = `${key}:${walkWell.placeSeed}`;
    const pos = personalPos(map, memoryKey, player, walkWell.placeSeed, () => [
      ...found.map((w) => w.pos),
      ...[...memoryOf(map).personal].flatMap(([k, p]) => (k === memoryKey ? [] : [p])),
    ]);
    found.push({ key, pos, at: { kind: 'walkby' } });
    found.sort((a, b) => distance(a.pos, player) - distance(b.pos, player));
  }
  return found;
}
