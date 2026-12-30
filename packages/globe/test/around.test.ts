import { rawContent, content as realContent } from '@game/content';
import type { GameContent, PersonalSpawn, PlayerState, RealmRuleId, Vec2 } from '@game/core';
import {
  BALANCE,
  createContent,
  dayKey,
  distance,
  execute,
  MINUTE,
  newPlayer,
  spawnWindow,
  wildAt,
  windowEnd,
} from '@game/core';
import { describe, expect, it } from 'vitest';
import { buildGlobeMap, emptyGlobeMap, neighbours, personalPlace, walkable, wellsNear } from '../src/index.ts';
import { groundOf } from '../src/map/ground.ts';
import { timed } from './clock.ts';
import { makeTown, packsOf } from './town.ts';

const NOW = Date.parse('2026-12-24T14:05:00Z');
const CLOCK = { now: NOW, tz: 60 };
const globe = { center: { lat: 40.4168, lng: -3.7038 }, radiusM: 800, salt: 'AAECAwQFBgcICQoLDA0ODw' };
const map = buildGlobeMap(globe, packsOf(makeTown(800), globe.center, 800));
const ground = groundOf(map);
const HOME: Vec2 = { x: 30, y: 60 };

const withRule = (rule: RealmRuleId): GameContent =>
  createContent({ ...rawContent, realms: rawContent.realms.map((r) => ({ ...r, rule })) });
const player = (patch: Partial<PlayerState> = {}): PlayerState => ({
  ...newPlayer(realContent, { id: 'walker', now: NOW, guest: true, profile: { ageBand: 'kid' } }),
  seeds: { [dayKey(CLOCK)]: 4711 },
  ...patch,
});
const guest = (id: string, placeSeed: number): PersonalSpawn => ({
  id,
  speciesId: 'fortling',
  kind: 'walkby',
  ring: 0,
  prismatic: false,
  size: 'normal',
  placeSeed,
  bornAt: NOW,
  expiresAt: NOW + 12 * MINUTE,
});
/** A walk through the town: along the streets around the park. */
const walk: Vec2[] = Array.from({ length: 160 }, (_, i) => ({ x: -200 + i * 2.5, y: 118 + 10 * Math.sin(i / 20) }));

describe('personalPlace', () => {
  it('is 12-28 m away on walkable ground, never on a road, never across a major road', () => {
    const all = map.places.flatMap(({ pos: from }) =>
      [3, 7922, 15841, 23760].map((seed) => ({ from, pos: personalPlace(map, from, seed) })),
    );
    expect(all.length).toBeGreaterThan(1200);
    expect(Math.min(...all.map(({ from, pos }) => distance(from, pos)))).toBeGreaterThanOrEqual(12);
    expect(all.filter(({ from, pos }) => distance(from, pos) > 28).length / all.length).toBeLessThan(0.002);
    expect(all.filter(({ pos }) => !walkable(map, pos))).toEqual([]);
    expect(all.filter(({ pos }) => ground.onRoad(pos.x, pos.y, 0.5))).toEqual([]);
    expect(all.filter(({ from, pos }) => ground.crossesMajor(from.x, from.y, pos.x, pos.y))).toEqual([]);
  });

  it('depends only on the seed and the player, and different seeds go in different directions', () => {
    expect(personalPlace(map, HOME, 5)).toEqual(personalPlace(map, { ...HOME }, 5));
    const directions = new Set(
      Array.from({ length: 40 }, (_, seed) => {
        const p = personalPlace(map, HOME, seed);
        return Math.floor((Math.atan2(p.y - HOME.y, p.x - HOME.x) + Math.PI) / (Math.PI / 6));
      }),
    );
    expect(directions.size).toBeGreaterThanOrEqual(4);
  });

  it('prefers public ground to private gardens', () => {
    let open = 0;
    const from = map.places.filter((p) => p.ring === 0);
    for (const { pos, slot } of from) {
      const p = personalPlace(map, pos, slot);
      const road = ground.nearestRoad(p.x, p.y, 7);
      if (road || ground.parks.inside(p.x, p.y)) open++;
    }
    expect(open / from.length).toBeGreaterThan(0.95);
  });

  it('keeps every visitor five metres away from the river, also when the player walks along it', () => {
    const toWater = ({ x, y }: Vec2): number => (ground.water.inside(x, y) ? 0 : ground.water.borderDistance(x, y, 30));
    const bank: Vec2[] = [];
    for (let x = -400; x <= 400; x += 25)
      for (let y = -300; y < 0; y += 1)
        if (walkable(map, { x, y }) && toWater({ x, y }) > 0.5 && toWater({ x, y }) < 2) bank.push({ x, y });
    expect(bank.length).toBeGreaterThan(40);
    const all = Array.from({ length: 200 }, (_, seed) => personalPlace(map, bank[seed % bank.length]!, seed));
    expect(Math.min(...all.map(toWater))).toBeGreaterThanOrEqual(5);
    // and they still come close enough to say hello, although no path leads along this river
    const near = all.filter((pos, seed) => distance(pos, bank[seed % bank.length]!) <= BALANCE.reach.interactM);
    expect(near.length).toBeGreaterThan(160);
  });

  it('waits at the street or in the park for whoever stands in a garden, and never beside a big road', () => {
    const from: Vec2[] = [];
    for (let x = -550; x <= 550; x += 23)
      for (let y = -550; y <= 550; y += 23)
        if (walkable(map, { x, y }) && !ground.isPublic(x, y) && !ground.onRoad(x, y, 0)) from.push({ x, y });
    expect(from.length).toBeGreaterThan(400);
    const all = from.map((pos, seed) => personalPlace(map, pos, seed));
    // without a street within 70 metres they come to where the family is
    expect(all.filter(({ x, y }) => ground.isPublic(x, y)).length / all.length).toBeGreaterThan(0.97);
    expect(all.filter(({ x, y }) => ground.nearestRoad(x, y, 9.9, (c) => c === 'major'))).toEqual([]);
    // the first try was the front door of somebody
    expect(all.filter((pos, i) => distance(pos, from[i]!) <= BALANCE.reach.interactM).length).toBeGreaterThan(
      all.length * 0.9,
    );
  });

  it('comes to a family that is far away from every street', () => {
    const packs = packsOf(
      { roads: [{ c: 'street', p: [-700, -300, 700, -300] }], parks: [], water: [], buildings: [], spots: [] },
      globe.center,
      800,
    );
    const field = buildGlobeMap(globe, packs);
    expect(field.attribution).not.toBe('');
    for (let seed = 0; seed < 20; seed++) {
      const pos = personalPlace(field, { x: 50, y: 300 }, seed);
      expect(distance(pos, { x: 50, y: 300 })).toBeLessThanOrEqual(28);
    }
  });

  it('still finds something for a player outside the globe or in the middle of the river', () => {
    for (const from of [
      { x: 900, y: 0 },
      { x: 0, y: -170 },
      { x: -2000, y: 2000 },
    ]) {
      const pos = personalPlace(map, from, 9);
      expect(walkable(map, pos)).toBe(true);
      expect(ground.water.inside(pos.x, pos.y)).toBe(false);
    }
  });
});

describe('neighbours', () => {
  const content = withRule('none');

  it('are exactly the wild creatures that the server will accept', () => {
    const state = player();
    const list = neighbours(map, state, content, CLOCK, HOME);
    expect(list.length).toBeGreaterThan(3);
    const window = spawnWindow(NOW);
    for (const n of list) {
      if (n.from.kind !== 'wild') throw new Error('unexpected');
      expect(n.spawn).toEqual(wildAt(content, state, 60, n.from.slot, window, n.from.ring));
      expect(n.endsAt).toBe(windowEnd(window));
      expect(distance(n.pos, HOME)).toBeLessThanOrEqual(BALANCE.reach.sightM);
      expect(n.hidden || n.windy).toBe(false);
    }
    const expected = map.places.filter(
      (p) => distance(p.pos, HOME) < 180 && wildAt(content, state, 60, p.slot, window, p.ring),
    );
    for (const p of expected) expect(list.some((n) => n.from.kind === 'wild' && n.from.slot === p.slot)).toBe(true);
    // and the command that they lead to is really accepted
    const { from } = list[0]!;
    const start = execute(
      { ...state, outing: null },
      { type: 'outing.start', together: true },
      { now: NOW, tz: 60, content },
    );
    if (!start.ok) throw new Error(start.message);
    const met = execute(start.state, { type: 'purify.start', from, mode: 'steps' }, { now: NOW, tz: 60, content });
    expect(met.ok).toBe(true);
    if (met.ok)
      expect(neighbours(map, met.state, content, CLOCK, HOME).some((n) => n.key === list[0]!.key)).toBe(false);
  });

  it('come closest first and change every half hour', () => {
    const state = player();
    const now = neighbours(map, state, content, CLOCK, HOME);
    const later = neighbours(map, state, content, { ...CLOCK, now: NOW + 30 * MINUTE }, HOME);
    now.forEach((n, i) => {
      if (i) expect(distance(n.pos, HOME)).toBeGreaterThanOrEqual(distance(now[i - 1]!.pos, HOME));
    });
    expect(later.map((n) => n.key)).not.toEqual(now.map((n) => n.key));
  });

  it('are seen from farther away with the looking glass, but only as long as it lasts', () => {
    const count = (patch: Partial<PlayerState>): number => neighbours(map, player(patch), content, CLOCK, HOME).length;
    const plain = count({});
    expect(count({ finder: { until: NOW + 1000, radiusM: 400 } })).toBeGreaterThan(plain * 2);
    expect(count({ finder: { until: NOW - 1000, radiusM: 400 } })).toBe(plain);
    expect(neighbours(map, player(), content, CLOCK, HOME, 60).every((n) => distance(n.pos, HOME) <= 60)).toBe(true);
  });

  it('personal ones stay where they are while the player walks, and come after a player who has left', () => {
    const state = player({ personal: [guest('a', 11), guest('b', 12), guest('c', 13)] });
    const seen = new Map<string, Vec2[]>();
    for (const pos of walk) {
      const mine = neighbours(map, state, content, CLOCK, pos).filter((n) => n.from.kind === 'personal');
      expect(mine).toHaveLength(3);
      for (const n of mine) {
        expect(distance(n.pos, pos)).toBeLessThanOrEqual(90);
        const list = seen.get(n.key) ?? [];
        const last = list[list.length - 1];
        if (last !== n.pos) list.push(n.pos);
        seen.set(n.key, list);
        for (const m of mine) if (m !== n) expect(distance(m.pos, n.pos)).toBeGreaterThanOrEqual(7);
      }
    }
    // 400 m of walking: each may follow a few times, not at every step
    for (const list of seen.values()) expect(list.length).toBeLessThanOrEqual(6);
  });

  it('expired personal ones are gone', () => {
    const state = player({ personal: [{ ...guest('old', 3), expiresAt: NOW - 1 }] });
    expect(neighbours(map, state, content, CLOCK, HOME).some((n) => n.key === 'p:old')).toBe(false);
  });

  it('"windy" carries them a few metres, somewhere else in every window', () => {
    const windy = withRule('windy');
    const state = player();
    const calm = new Map(map.places.map((p) => [p.slot, p.pos]));
    const at = (now: number): Map<number, Vec2> =>
      new Map(
        neighbours(map, state, windy, { ...CLOCK, now }, HOME, 400).flatMap((n) =>
          n.from.kind === 'wild' && n.windy ? [[n.from.slot, n.pos] as const] : [],
        ),
      );
    const first = at(NOW);
    expect(first.size).toBeGreaterThan(20);
    for (const [slot, pos] of first) {
      const d = distance(pos, calm.get(slot)!);
      expect(d).toBeGreaterThanOrEqual(3);
      expect(d).toBeLessThanOrEqual(8);
      expect(ground.standable(pos.x, pos.y)).toBe(true);
      expect(ground.water.borderDistance(pos.x, pos.y, 5)).toBe(5);
      // the wind blows nobody over a fence. The middle of a square is public as well, only the map does not know how far
      const from = calm.get(slot)!;
      if (ground.isPublic(from.x, from.y)) expect(ground.isPublic(pos.x, pos.y)).toBe(true);
    }
    const second = at(NOW + 30 * MINUTE);
    const both = [...first].filter(([slot]) => second.has(slot));
    expect(both.length).toBeGreaterThan(3);
    for (const [slot, pos] of both) expect(second.get(slot)).not.toEqual(pos);
  });

  it('"snowfall" hides them until the player has been close', () => {
    const snow = withRule('snowfall');
    const state = player({ personal: [guest('s', 21)] });
    const list = neighbours(map, state, snow, CLOCK, HOME);
    for (const n of list) expect(n.hidden).toBe(n.from.kind === 'wild' && distance(n.pos, HOME) > 60);
    const target = list.find((n) => n.hidden)!;
    expect(neighbours(map, state, snow, CLOCK, target.pos).find((n) => n.key === target.key)!.hidden).toBe(false);
    // it does not go back under the snow
    expect(neighbours(map, state, snow, CLOCK, HOME).find((n) => n.key === target.key)!.hidden).toBe(false);
    const glass = player({ finder: { until: NOW + 1000, radiusM: 200 } });
    expect(neighbours(map, glass, snow, CLOCK, { x: -300, y: 200 }).some((n) => n.hidden)).toBe(false);
  });

  it('are fast enough to ask for every second', () => {
    const state = player();
    neighbours(map, state, content, CLOCK, HOME);
    const ms = timed(() => {
      for (let i = 0; i < 200; i++) neighbours(map, state, content, CLOCK, { x: HOME.x + i, y: HOME.y });
    });
    expect(ms / 200).toBeLessThan(5);
  });
});

describe('wells', () => {
  it('show when they rest', () => {
    const at = map.places.find((p) => p.well && p.ring === 0)!;
    const near = wellsNear(map, player(), NOW, at.pos);
    expect(near[0]).toMatchObject({ key: `well:${at.slot}`, pos: at.pos, at: { kind: 'map', slot: at.slot } });
    expect(near[0]!.restsUntil).toBeUndefined();
    const until = NOW + 3_600_000;
    expect(wellsNear(map, player({ claims: { [`w:${at.slot}`]: until } }), NOW, at.pos)[0]!.restsUntil).toBe(until);
    expect(
      wellsNear(map, player({ claims: { [`w:${at.slot}`]: NOW - 5 } }), NOW, at.pos)[0]!.restsUntil,
    ).toBeUndefined();
  });

  it('a creature on the same cell stands beside the well', () => {
    const content = withRule('none');
    let checked = 0;
    for (let k = 0; k < 6; k++) {
      const clock = { ...CLOCK, now: NOW + k * 30 * MINUTE };
      for (const n of neighbours(map, player(), content, clock, HOME, 800)) {
        const well =
          n.from.kind === 'wild' && map.places.find((p) => p.well && n.from.kind === 'wild' && p.slot === n.from.slot);
        if (!well) continue;
        checked++;
        expect(distance(well.pos, n.pos)).toBeGreaterThanOrEqual(4);
        if (ground.isPublic(well.pos.x, well.pos.y)) expect(ground.isPublic(n.pos.x, n.pos.y)).toBe(true);
      }
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('the little well stays while the player walks past', () => {
    const state = player({ walkWell: { id: 'w1', placeSeed: 99, bornAt: NOW, expiresAt: NOW + 20 * MINUTE } });
    const spots = new Set<Vec2>();
    for (const pos of walk.slice(0, 30)) {
      const well = wellsNear(map, state, NOW, pos).find((w) => w.at.kind === 'walkby')!;
      expect(distance(well.pos, pos)).toBeLessThanOrEqual(90);
      spots.add(well.pos);
    }
    expect(spots.size).toBe(1);
    expect(wellsNear(map, state, NOW + 21 * MINUTE, walk[0]!).some((w) => w.at.kind === 'walkby')).toBe(false);
  });
});

describe('the invented meadow', () => {
  it('has neighbours and wells everywhere', () => {
    const meadow = emptyGlobeMap();
    const state = player();
    for (const pos of [
      { x: 0, y: 0 },
      { x: 300, y: -200 },
      { x: -500, y: 400 },
    ]) {
      expect(neighbours(meadow, state, realContent, CLOCK, pos).length).toBeGreaterThan(3);
      expect(wellsNear(meadow, state, NOW, pos, 400).length).toBeGreaterThan(0);
    }
  });
});
