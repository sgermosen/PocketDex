import type { Vec2 } from '@game/core';
import type { GlobeMap, Neighbour, WellPlace } from '@game/globe';
import { emptyGlobeMap } from '@game/globe';
import { describe, expect, it } from 'vitest';
import type { Margins, Screen } from '../../src/stage/camera/shots.ts';
import { freeArea } from '../../src/stage/camera/shots.ts';
import type { FlatThing } from '../../src/stage/flat/flat.ts';
import {
  apart,
  BUDDY_AT,
  besideKeeper,
  cut,
  flatTap,
  flatView,
  frameOf,
  SIZE,
  stillFits,
  toMap,
  toScreen,
} from '../../src/stage/flat/flat.ts';
import { asText, placesOf, standingAround } from '../../src/stage/flat/things.ts';

const PHONE: Screen = { width: 390, height: 844 };
const MARGINS: Margins = { top: 120, bottom: 260, left: 0, right: 0 };
const keeper: Vec2 = { x: 130, y: -70 };
const road = (...p: number[]) => ({ c: 'street', p }) as GlobeMap['roads'][number];
const mapWith = (more: Partial<GlobeMap>): GlobeMap => ({ ...emptyGlobeMap(), ...more });

describe('the view from above', () => {
  for (const kind of ['follow', 'overview'] as const)
    it(`leads there and back again: ${kind}`, () => {
      const view = flatView(kind, PHONE, MARGINS, 1000);
      for (const pos of [keeper, { x: 0, y: 0 }, { x: -412.5, y: 733 }]) {
        const back = toMap(view, keeper, toScreen(view, keeper, pos));
        expect(back.x).toBeCloseTo(pos.x);
        expect(back.y).toBeCloseTo(pos.y);
      }
    });

  it('has the north above and the east at the right', () => {
    const view = flatView('follow', PHONE, MARGINS, 1000);
    const here = toScreen(view, keeper, keeper);
    const north = toScreen(view, keeper, { x: keeper.x, y: keeper.y + 40 });
    const east = toScreen(view, keeper, { x: keeper.x + 40, y: keeper.y });
    expect(north.y).toBeLessThan(here.y);
    expect(north.x).toBe(here.x);
    expect(east.x).toBeGreaterThan(here.x);
  });

  it('shows whoever waits 85 m to the side, on a small phone and on a tablet', () => {
    for (const screen of [
      { width: 320, height: 568 },
      { width: 820, height: 1180 },
    ]) {
      const view = flatView('follow', screen, MARGINS, 1000);
      expect(view.scale).toBeGreaterThanOrEqual(1.4);
      expect(view.scale).toBeLessThanOrEqual(3);
      for (const side of [-85, 85]) {
        const { x } = toScreen(view, keeper, { x: keeper.x + side, y: keeper.y });
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(screen.width);
      }
    }
  });

  it('holds the whole globe in the free part of the screen', () => {
    const view = flatView('overview', PHONE, MARGINS, 1500);
    const free = freeArea(PHONE, MARGINS);
    const [north, south] = [1500, -1500].map((y) => toScreen(view, { x: 0, y: 0 }, { x: 0, y }).y);
    expect(north).toBeGreaterThanOrEqual(free.y);
    expect(south).toBeLessThanOrEqual(free.y + free.height);
  });
});

it('keeps the keeper out of the panel of the lowest phone', () => {
  // as the globe says it while somebody is close: 48 points are left between the lines at the top and the panel
  const { y } = flatView('follow', { width: 320, height: 568 }, { top: 200, bottom: 320, left: 0, right: 190 }, 1000);
  expect(y).toBe(230);
});

describe('the ground', () => {
  it('is cut out: what only crosses stays, and what is far away does not', () => {
    const crossing = road(-900, 10, 900, 10);
    const inside = road(5, 5, 20, 20);
    const far = road(400, 400, 500, 500);
    const pond = [380, 380, 420, 380, 400, 420];
    const map = mapWith({ roads: [crossing, inside, far], water: [pond], parks: [] });
    expect(cut(map, { x: 0, y: 0 }, 100).roads).toEqual([crossing, inside]);
    expect(cut(map, { x: 0, y: 0 }, 100).water).toEqual([]);
    expect(cut(map, { x: 400, y: 400 }, 50)).toMatchObject({ roads: [far], water: [pond] });
  });

  it('is not disturbed by a road without a point', () => {
    const map = mapWith({ roads: [road(), road(1, 1)] });
    expect(cut(map, { x: 0, y: 0 }, 100).roads).toHaveLength(1);
  });

  it('is painted again only when its edge comes near', () => {
    const view = flatView('follow', PHONE, MARGINS, 1000);
    const at = (x: number, scale = view.scale) => frameOf('follow', PHONE, { ...view, scale }, { x, y: 0 }, 1000);
    expect(stillFits(at(0), at(39))).toBe(true);
    expect(stillFits(at(0), at(41))).toBe(false);
    expect(stillFits(at(0), at(0, view.scale * 1.05))).toBe(true);
    expect(stillFits(at(0), at(0, view.scale * 1.3))).toBe(false);
  });
});

describe('a finger on the map', () => {
  const view = flatView('follow', PHONE, MARGINS, 1000);
  const somebody = (key: string, x: number, y: number): FlatThing => ({
    tap: { on: 'creature', key },
    pos: { x, y },
    points: SIZE.creature / 2,
  });

  it('means the closer one of two that wait together', () => {
    const two = [somebody('left', 100, 0), somebody('right', 112, 0)];
    expect(flatTap(toScreen(view, keeper, { x: 104, y: 0 }), two, view, keeper)).toEqual({
      on: 'creature',
      key: 'left',
    });
    expect(flatTap(toScreen(view, keeper, { x: 109, y: 0 }), two, view, keeper)).toEqual({
      on: 'creature',
      key: 'right',
    });
  });

  it('finds small things as well', () => {
    const well: FlatThing = { tap: { on: 'well', key: 'w' }, pos: { x: 0, y: 0 }, points: 5 };
    const { x, y } = toScreen(view, keeper, well.pos);
    expect(flatTap({ x: x + 27, y }, [well], view, keeper)).toEqual(well.tap);
    expect(flatTap({ x: x + 29, y }, [well], view, keeper).on).toBe('ground');
  });

  it('means the ground everywhere else, and says where', () => {
    const tap = flatTap(toScreen(view, keeper, { x: 60, y: 20 }), [somebody('far', -90, 0)], view, keeper);
    expect(tap.on).toBe('ground');
    if (tap.on !== 'ground') return;
    expect(tap.pos.x).toBeCloseTo(60);
    expect(tap.pos.y).toBeCloseTo(20);
  });
});

describe('who stands around', () => {
  const map = emptyGlobeMap();
  const view = flatView('follow', PHONE, MARGINS, map.radiusM);
  const neighbour = (key: string, x: number, y: number, hidden = false): Neighbour =>
    ({ key, pos: { x, y }, hidden, spawn: { speciesId: 'snoozle' } }) as Neighbour;
  const around = (near: Neighbour[], from: Vec2, seen = new Set<string>(), wells: WellPlace[] = []) =>
    standingAround({ kind: 'follow', map, keeper: from, near, wells, view, screen: PHONE, seen });
  const drawn = (things: ReturnType<typeof around>, key: string) => things.find((one) => one.key === key);

  it('peeks out of the Mist when the keeper comes, and does not flicker at the line', () => {
    const seen = new Set<string>();
    const here = [neighbour('a', 0, 92)];
    expect(drawn(around(here, { x: 0, y: 0 }, seen), 'a')?.drawing).toBe('mist');
    expect(drawn(around(here, { x: 0, y: 10 }, seen), 'a')?.drawing).toBe('creature');
    expect(drawn(around(here, { x: 0, y: 0 }, seen), 'a')?.drawing).toBe('creature');
    expect(drawn(around(here, { x: 0, y: -12 }, seen), 'a')?.drawing).toBe('mist');
  });

  it('is a surprise under the snow: nobody can touch it or see who it is', () => {
    const heap = drawn(around([neighbour('a', 0, 60, true)], { x: 0, y: 0 }), 'a');
    expect(heap).toMatchObject({ drawing: 'heap', tap: null });
    expect(heap).not.toHaveProperty('neighbour');
  });

  it('shows a dozen at most, and the closest on top', () => {
    const many = Array.from({ length: 20 }, (_, i) => neighbour(`n${i}`, -80 + 8 * i, 60));
    const near = around([neighbour('me', 20, 20), ...many], { x: 0, y: 0 }).filter(({ tap }) => tap?.on === 'creature');
    expect(near).toHaveLength(12);
    expect(near.at(-1)?.key).toBe('me');
  });

  it('keeps everybody asleep while the globe lies in the hand', () => {
    const things = standingAround({
      kind: 'overview',
      map,
      keeper: { x: 0, y: 0 },
      near: [neighbour('a', 0, 20)],
      wells: [],
      view: flatView('overview', PHONE, MARGINS, map.radiusM),
      screen: PHONE,
      seen: new Set(),
    });
    expect(things.map(({ drawing }) => drawing)).toEqual(['home']);
    expect(things[0]!.pos).toEqual(placesOf(map).home);
  });

  it('is drawn anew only when something looks different', () => {
    const here = [neighbour('a', 0, 60)];
    const seen = new Set<string>();
    const text = asText(around(here, { x: 0, y: 0 }, seen));
    expect(asText(around(here, { x: 0.8, y: 0 }, seen))).toBe(text);
    expect(asText(around([neighbour('a', 0, 60, true)], { x: 0, y: 0 }, seen))).not.toBe(text);
  });
});

describe('drawings that would lie on each other', () => {
  const at = (x: number, y: number) => ({ pos: { x, y }, points: 28 });
  it('make room, and the first one stays', () => {
    const [first, second, third] = apart([at(0, 0), at(3, 0), at(200, 0)], 2);
    expect(first).toEqual(at(0, 0));
    expect(Math.hypot(second!.pos.x, second!.pos.y) * 2).toBeGreaterThan(50);
    expect(third).toEqual(at(200, 0));
  });
  it('do so in the same place as well', () => {
    const [one, two] = apart([at(5, 5), at(5, 5)], 2);
    expect(Math.hypot(one!.pos.x - two!.pos.x, one!.pos.y - two!.pos.y)).toBeGreaterThan(20);
  });
  it('do not lie on the keeper, and stay in their direction', () => {
    expect(besideKeeper(100, 0, 54, false)).toEqual({ x: 100, y: 0 });
    expect(besideKeeper(-10, 0, 54, false).x).toBe(-54);
    expect(besideKeeper(0, 0, 54, false)).toEqual({ x: 0, y: -54 });
  });
  it('do not lie behind the buddy either', () => {
    for (let degrees = 0; degrees < 360; degrees += 15) {
      const [x, y] = [Math.cos((degrees * Math.PI) / 180) * 20, Math.sin((degrees * Math.PI) / 180) * 20];
      const at = besideKeeper(x, y, 54, true);
      expect(Math.hypot(at.x, at.y)).toBeGreaterThan(53.9);
      expect(Math.hypot(at.x - BUDDY_AT.x, at.y - BUDDY_AT.y)).toBeGreaterThan(40);
      expect(Math.atan2(at.y, at.x)).toBeCloseTo(Math.atan2(y, x));
    }
  });
});
