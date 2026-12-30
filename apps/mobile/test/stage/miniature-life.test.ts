import { content } from '@game/content';
import { describe, expect, it } from 'vitest';
import { CHIMNEY } from '../../src/stage/clay/little-world.ts';
import { miniatureOf } from '../../src/stage/globe/miniature.ts';
import type { Cloud } from '../../src/stage/globe/small-moves.ts';
import {
  inTheAir,
  puffAt,
  pushed,
  swellAt,
  swellOf,
  touchedAt,
  turnedBy,
  whirlOf,
} from '../../src/stage/globe/small-moves.ts';

const steps = (from: number, to: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
const SNOW = {
  sprite: 'flake',
  colors: ['#ffffff', '#dfeaff'],
  many: 1,
  size: 1,
  spin: 30,
} as unknown as Parameters<typeof whirlOf>[0];

describe('what moves in the little world', () => {
  it('lets the light swell once after a touch, and leaves it alone when nobody has touched it', () => {
    expect(swellAt(0)).toBe(0);
    expect(Math.max(...steps(0, 4, 80).map(swellAt))).toBeGreaterThan(0.95);
    for (const seconds of [3, 60, Number.POSITIVE_INFINITY]) expect(swellAt(seconds)).toBe(0);
    // no flicker: it takes a third of a second or more to become bright
    const each = steps(0, 4, 240).map(swellAt);
    for (let i = 1; i < each.length; i++) expect(Math.abs(each[i]! - each[i - 1]!)).toBeLessThan(0.06);
  });

  it('never lets the light flicker when somebody drums on the glass, and keeps it on as long as that lasts', () => {
    for (const every of [0.1, 0.25, 0.7, 1.4, 2.5]) {
      let touches: readonly number[] = [];
      let last = 0;
      let next = 0;
      const lights = steps(0, 12, 720).map((now) => {
        if (now < 8 && now >= next) {
          touches = touchedAt(touches, now);
          next += every;
        }
        const light = swellOf(touches, now);
        expect(Math.abs(light - last), `every ${every} s, after ${now} s`).toBeLessThan(0.06);
        last = light;
        return light;
      });
      expect(touches.length).toBeLessThanOrEqual(2);
      if (every < 1) expect(Math.min(...lights.slice(60, 480))).toBeGreaterThan(0.9);
      expect(lights.at(-1)).toBe(0);
    }
  });

  it('lets wool rise out of the chimney, from nothing to nothing, and never through the glass', () => {
    const [x, y, z] = CHIMNEY;
    expect(puffAt(0, 1)).toEqual({ at: [x, y, z], width: 0 });
    expect(puffAt(1, 1).width).toBe(0);
    const heights = steps(0, 1, 20).map((way) => puffAt(way, 1).at[1]);
    expect([...heights].sort((a, b) => a - b)).toEqual(heights);
    for (const realm of content.realms) {
      const { home } = miniatureOf(realm);
      for (const way of steps(0, 1, 20)) {
        const { at, width } = puffAt(way, Math.sign(home.turn));
        const [a, b, c] = turnedBy(home.turn, at, home.height);
        const out = Math.hypot(home.at[0] + a, home.at[1] + b, home.at[2] + c) + (width / 2) * home.height;
        expect(out, realm.id).toBeLessThan(0.93);
      }
    }
  });

  it('throws the flakes up below the glass, and lets them settle before they are gone', () => {
    for (const layer of whirlOf(SNOW, undefined)) {
      const { speed, fall = 0, height = 0, life, room = [0, 0, 0], size } = layer;
      const gone = (life[0] + life[1]) / 2;
      const at = (seconds: number, up: number): number => height + up * seconds - (fall * seconds * seconds) / 2;
      for (const up of [speed[0][1], speed[1][1]]) {
        for (const seconds of steps(0, gone, 40)) {
          const aside = Math.hypot(room[0] + speed[1][0] * seconds, room[2] + speed[1][2] * seconds);
          // under the ground nobody sees them any more
          if (at(seconds, up) > 0) expect(Math.hypot(aside, at(seconds, up)) + size[0] / 2).toBeLessThan(1);
        }
        expect(at(gone, up)).toBeLessThan(0.3);
      }
    }
    for (const { colors } of whirlOf(SNOW, ['#ff0000', '#00ff00'])) expect(colors).toEqual(['#ff0000', '#00ff00']);
    // half as many when the globe has few of them
    const all = (many: number): number =>
      whirlOf({ ...SNOW, many }, undefined).reduce((sum, { count }) => sum + count, 0);
    expect(all(0.5)).toBe(all(1) / 2);
    expect(all(1)).toBeGreaterThan(150);
  });

  it('lets the flakes in the air go on falling when somebody drums on the glass, and never throws up too many', () => {
    const life = Math.max(...whirlOf(SNOW, undefined).map((layer) => (layer.over ?? 0) + layer.life[1]));
    /** Two touches a second for so long, and then nobody any more. */
    const drum = (seconds: number): Array<{ now: number; clouds: readonly Cloud[] }> => {
      let clouds: readonly Cloud[] = [];
      return steps(0, seconds + 12, (seconds + 12) * 10).map((now, i) => {
        clouds = inTheAir(clouds, now);
        if (i % 5 === 0 && now <= seconds) clouds = pushed(clouds, now);
        return { now, clouds };
      });
    };
    const moments = drum(20);
    for (const [i, { now, clouds }] of moments.entries()) {
      const names = clouds.map(({ id }) => id);
      expect(new Set(names).size).toBe(names.length);
      expect(names.length).toBeLessThanOrEqual(3);
      // a cloud only goes when its last flake lies on the ground
      const gone = moments[i - 1]?.clouds.filter(({ id }) => !names.includes(id)) ?? [];
      for (const { since } of gone) expect(now - since).toBeGreaterThan(life);
    }
    // the first touch and every pause are answered at once, and the air never gets empty in between
    expect(moments[0]!.clouds).toHaveLength(1);
    expect(moments.filter(({ now }) => now > 6 && now < 20).every(({ clouds }) => clouds.length > 1)).toBe(true);
    expect(moments.at(-1)!.clouds).toEqual([]);
    expect(pushed([], 40)).toHaveLength(1);
    // nothing is drawn anew while nothing changes
    const { clouds } = moments[3]!;
    expect(inTheAir(clouds, 0.4)).toBe(clouds);
    expect(pushed(clouds, 0.4)).toBe(clouds);
  });

  it('knows where a place of the little world is while the globe turns', () => {
    const near = (a: readonly number[], b: readonly number[]): void =>
      a.forEach((value, i) => void expect(value).toBeCloseTo(b[i]!, 6));
    near(turnedBy(0, [0.2, 0.1, 0.7], 3), [0.6, 0.3, 2.1]);
    // a quarter turn brings the front to the east, as with every other thing on stage
    near(turnedBy(90, [0, 0.1, 1], 2), [2, 0.2, 0]);
    near(turnedBy(180, [0.5, 0, 1], 1), [-0.5, 0, -1]);
  });
});
