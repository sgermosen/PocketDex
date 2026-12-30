import { describe, expect, it } from 'vitest';
import type { Shot } from '../../src/stage/camera/shots.ts';
import {
  fogIn,
  hazeAt,
  isLow,
  isThrough,
  shotOnWay,
  VEIL_S,
  veilAt,
  wayBetween,
  worldsAt,
} from '../../src/stage/globe/flight.ts';
import { followShot, glassOf, overviewShot } from '../../src/stage/globe/view.ts';
import { turnBetween } from '../../src/stage/math.ts';

const NONE = { top: 0, bottom: 0, left: 0, right: 0 };
const SCREENS = [
  { screen: { width: 390, height: 844 }, margins: { ...NONE, top: 90, bottom: 300 } },
  { screen: { width: 320, height: 568 }, margins: { ...NONE, top: 60, bottom: 300 } },
  { screen: { width: 820, height: 1180 }, margins: { ...NONE, top: 90, bottom: 280 } },
];
const RADII = [250, 800, 2_000];
interface Flight {
  radiusM: number;
  glass: number;
  from: Shot;
  to: Shot;
}
/** Down into the streets and back again, on every phone and in every globe. */
const flights = SCREENS.flatMap(({ screen, margins }) =>
  RADII.flatMap((radiusM): Flight[] => {
    const glass = glassOf(radiusM);
    const outside = overviewShot(radiusM, screen, margins);
    const inside = followShot([radiusM * 0.6, 4, -radiusM * 0.3], -120, 1, screen, margins);
    return [
      { radiusM, glass, from: outside, to: inside },
      { radiusM, glass, from: inside, to: outside },
    ];
  }),
);
const frames = ({ from, to, glass }: Flight): Shot[] => {
  const way = wayBetween(from.distance, to.distance, glass);
  return Array.from({ length: Math.ceil(way.seconds * 60) + 1 }, (_, i) =>
    shotOnWay(from, to, way.distance(i / 60), glass),
  );
};

describe('the way through the glass', () => {
  it('never shows two worlds at once, and mist lies over the moment between them', () => {
    for (const flight of flights) {
      const seen = frames(flight).map(({ distance }) => worldsAt(distance, flight.glass));
      for (const { little, streets, mist } of seen) {
        expect(Math.min(little, streets)).toBe(0);
        expect(Math.max(little, streets) + mist).toBeCloseTo(1, 6);
      }
      const down = flight.from.distance > flight.to.distance;
      expect(seen[0]).toEqual(down ? { little: 1, streets: 0, mist: 0 } : { little: 0, streets: 1, mist: 0 });
      expect(seen.at(-1)).toEqual(down ? { little: 0, streets: 1, mist: 0 } : { little: 1, streets: 0, mist: 0 });
      // long enough to see how one of them sinks and the other one rises, but nobody waits
      expect(seen.filter(({ mist }) => mist > 0).length / 60).toBeGreaterThan(0.6);
      expect(seen.length / 60).toBeLessThan(6);
    }
  });

  it('is one soft move: it never turns back, never jumps, and begins and ends at rest', () => {
    for (const flight of flights) {
      const shots = frames(flight);
      const { from, to } = flight;
      expect(shots[0]!.distance).toBeCloseTo(from.distance, 6);
      expect(shots.at(-1)!.distance).toBeCloseTo(to.distance, 6);
      const steps = shots.slice(1).map((shot, i) => Math.log(shot.distance / shots[i]!.distance));
      const side = Math.sign(to.distance - from.distance);
      for (const step of steps) {
        expect(step * side).toBeGreaterThanOrEqual(-1e-9);
        expect(Math.abs(step)).toBeLessThan(0.055);
      }
      expect(Math.abs(steps[0]!)).toBeLessThan(0.004);
      // seen from the camera nothing slides away under it
      for (const [i, shot] of shots.slice(1).entries()) {
        const before = shots[i]!;
        const aside = Math.hypot(...shot.target.map((v, k) => v - before.target[k]!));
        expect(aside / shot.distance, `metre ${Math.round(shot.distance)}`).toBeLessThan(0.05);
      }
      const last = shots.at(-1)!;
      expect(last.target.every((v, k) => Math.abs(v - to.target[k]!) < 0.01)).toBe(true);
      expect(Math.cos(((last.yaw - to.yaw) * Math.PI) / 180)).toBeCloseTo(1, 6);
    }
  });

  it('shows the whole town from above, and lets the haze of the streets come from picture to picture', () => {
    for (const flight of flights) {
      const { radiusM, glass } = flight;
      const shots = frames(flight);
      const hazes = shots.map(({ distance }) => hazeAt(distance, radiusM, glass));
      for (const [i, haze] of hazes.slice(1).entries())
        for (const k of [0, 1] as const)
          expect(
            Math.abs(Math.log(haze[k] / hazes[i]![k])),
            `metre ${Math.round(shots[i]!.distance)} of a globe of ${radiusM} m`,
          ).toBeLessThan(0.15);
      // the streets have just come out of the mist
      const above = shots
        .filter(({ distance }) => worldsAt(distance, glass).streets > 0.99)
        .map((shot) => shot.distance);
      const [begins] = hazeAt(Math.max(...above), radiusM, glass);
      expect(begins).toBeGreaterThan(radiusM * 2.5);
      const [, ends] = hazeAt(Math.min(...above), radiusM, glass);
      expect(ends).toBeLessThan(200);
    }
  });

  it('brings the shadows of the streets while everything still moves', () => {
    for (const flight of flights) {
      const low = frames(flight).map(({ distance }) => isLow(distance, flight.glass));
      const down = flight.from.distance > flight.to.distance;
      expect(low[0]).toBe(!down);
      expect(low.at(-1)).toBe(down);
      expect(low.filter((is, i) => i > 0 && is !== low[i - 1])).toHaveLength(1);
      // the camera stands still at both ends
      expect(low.filter(Boolean).length / 60).toBeGreaterThan(0.5);
    }
  });

  it('turns the camera only while nobody can see anything', () => {
    for (const flight of flights) {
      const { from, to, glass } = flight;
      const shots = frames(flight);
      const turns = shots.slice(1).filter((shot, i) => Math.abs(shot.yaw - shots[i]!.yaw) > 1e-6);
      expect(turns).toHaveLength(1);
      expect(worldsAt(turns[0]!.distance, glass).mist).toBeGreaterThan(0.99);
      expect(isThrough(from.distance, turns[0]!.distance, glass)).toBe(true);
      expect(isThrough(from.distance, from.distance, glass)).toBe(false);
      expect(isThrough(from.distance, to.distance, glass)).toBe(true);
    }
    // somebody has changed the direction before the mist came: then it turns softly on the way
    const { from, to, glass } = flights[0]!;
    const early: Shot = { ...from, distance: glass * 1.4, yaw: 20 };
    const back = Array.from({ length: 50 }, (_, i) =>
      shotOnWay(early, from, early.distance * (from.distance / early.distance) ** (i / 49), glass),
    );
    for (const [i, shot] of back.slice(1).entries())
      expect(Math.abs(turnBetween(back[i]!.yaw, shot.yaw))).toBeLessThan(3);
    expect(back.at(-1)!.yaw).toBeCloseTo(from.yaw, 6);
    expect(to.yaw).not.toBe(from.yaw);
  });

  it('begins wherever a finger has left the camera', () => {
    const { glass, from, to } = flights[0]!;
    for (const zoom of [0.3, 0.55, 1.12]) {
      const way = wayBetween(from.distance * zoom, to.distance, glass);
      expect(way.distance(0)).toBeCloseTo(from.distance * zoom, 6);
      expect(way.distance(way.seconds + 5)).toBeCloseTo(to.distance, 6);
      expect(worldsAt(from.distance * zoom, glass).little).toBe(1);
    }
  });

  it('lets the mist come and go without a flash', () => {
    const distance = 900;
    const clear: [number, number] = [distance * 3.7, distance * 6.8];
    expect(fogIn(clear, distance, 0)).toEqual(clear);
    const covered = (away: number, mist: number): number => {
      const [begins, ends] = fogIn(clear, distance, mist);
      const t = Math.min(1, Math.max(0, (away - begins) / (ends - begins)));
      return t * t * (3 - 2 * t);
    };
    let before = 0;
    for (let mist = 0; mist <= 1.0001; mist += 0.01) {
      const now = covered(distance, Math.min(1, mist));
      expect(now).toBeGreaterThanOrEqual(before - 1e-9);
      expect(now - before).toBeLessThan(0.12);
      before = now;
    }
    // nothing is left of what lies in front of the camera
    expect(covered(distance * 0.55, 1)).toBe(1);

    // calm eyes see mist instead of a flight
    expect(veilAt(0)).toBe(0);
    expect(veilAt(VEIL_S / 2)).toBe(1);
    expect(veilAt(VEIL_S)).toBe(0);
  });
});
