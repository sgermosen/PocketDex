import { content } from '@game/content';
import type { Creature } from '@game/core';
import { describe, expect, it } from 'vitest';
import { createPilot } from '../../src/stage/actors/pilot.ts';
import type { Pose, Screen } from '../../src/stage/camera/shots.ts';
import { fitDistance, freeArea, groundAt, poseOf, project } from '../../src/stage/camera/shots.ts';
import {
  blanket,
  butterflyBody,
  butterflyWing,
  dreamStar,
  dressingScreen,
  mushrooms,
  photoSpot,
  seedBed,
  seedling,
  stall,
} from '../../src/stage/clay/garden.ts';
import { fromMiddle, meadow } from '../../src/stage/clay/meadow.ts';
import type { V3 } from '../../src/stage/math.ts';
import { seeded, turnBetween } from '../../src/stage/math.ts';
import { flight, perchesOf, sizeSeenFrom } from '../../src/stage/scenes/garden-butterflies.ts';
import { atHome, changed, guestsOf, knownOf, sleepsAt } from '../../src/stage/scenes/garden-guests.ts';
import type { Dweller, Idea } from '../../src/stage/scenes/garden-life.ts';
import { createLife, MOST_WALKERS } from '../../src/stage/scenes/garden-life.ts';
import { GRASS, gardenMood, nightDress } from '../../src/stage/scenes/garden-mood.ts';
import type { Garden, Point } from '../../src/stage/scenes/garden-places.ts';
import {
  away,
  BALL,
  BASKET,
  closestPlaces,
  DOORS,
  FRONT,
  gardenWith,
  glance,
  MOST_FRIENDS,
  placesFor,
} from '../../src/stage/scenes/garden-places.ts';
import {
  CLOSE_SHARE,
  closeUp,
  cornersOf,
  FACE,
  FOV,
  freeView,
  potsOnScreen,
  thingsInFront,
  wholeGarden,
} from '../../src/stage/scenes/garden-view.ts';
import { elbowOf, gateFor, wayTo } from '../../src/stage/scenes/garden-ways.ts';
import { agreement, trianglesOf, volume } from './solid.ts';

const POTS = [1, 2, 3, 4];
/** These try a thousand cases: about a second, on a busy machine several. */
const THOROUGH = { timeout: 30_000 };
const family = (count: number, name = 'friend'): string[] => Array.from({ length: count }, (_, i) => `${name}-${i}`);
const SCREENS: Record<string, Screen> = {
  phone: { width: 390, height: 844 },
  small: { width: 320, height: 568 },
  wide: { width: 430, height: 932 },
  tablet: { width: 820, height: 1180 },
};
/** The head of the screen, and the row of buttons with the tab bar. */
const MARGINS = { top: 127, bottom: 196, left: 0, right: 0 };

describe('places in the garden', () => {
  it('gives everybody a spot of their own, and the same one every time', () => {
    for (const pots of POTS)
      for (let count = 1; count <= MOST_FRIENDS; count++) {
        const places = placesFor(gardenWith(pots), family(count));
        expect(new Set(places.values()).size, `${count} friends, ${pots} pots`).toBe(count);
        expect(placesFor(gardenWith(pots), family(count))).toEqual(places);
      }
  });

  it('leaves room between friends, pots, doors and things', () => {
    for (const pots of POTS) {
      const garden = gardenWith(pots);
      for (const [i, spot] of garden.spots.entries()) {
        const where = `spot ${i}, ${pots} pots`;
        for (const other of garden.spots) if (other !== spot) expect(away(spot, other), where).toBeGreaterThan(0.7);
        for (const pot of garden.pots) expect(away(spot, pot), where).toBeGreaterThan(0.7);
        for (const door of Object.values(DOORS)) expect(away(spot, door), where).toBeGreaterThan(0.7);
        for (const thing of garden.things) expect(away(spot, thing), where).toBeGreaterThan(thing.wide + 0.25);
      }
    }
  });

  it('lets everybody keep their place when somebody comes or goes', () => {
    const garden = gardenWith(2);
    const twelve = family(12);
    const before = placesFor(garden, twelve);
    const more = placesFor(garden, [...twelve, 'new-one'], null, before);
    for (const uid of twelve) expect(more.get(uid)).toBe(before.get(uid));
    const fewer = placesFor(garden, twelve.slice(3), null, more);
    for (const uid of twelve.slice(3)) expect(fewer.get(uid)).toBe(before.get(uid));
  });

  it('lets friends look at each other without turning their backs on us', () => {
    const { spots } = gardenWith(3);
    const yawTo = (from: Point, to: Point): number => (Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI;
    // in front, and after a finger has turned the camera to both sides
    for (const viewer of [
      { x: 0, z: 11 },
      { x: -9, z: 6 },
      { x: 9, z: 6 },
    ])
      for (const me of spots)
        for (const other of spots) {
          if (me === other) continue;
          const looks = turnBetween(yawTo(me, viewer), yawTo(me, glance(me, other, viewer)));
          const wanted = turnBetween(yawTo(me, viewer), yawTo(me, other));
          expect(Math.abs(looks)).toBeLessThan(51);
          expect(looks * wanted).toBeGreaterThanOrEqual(0);
          if (Math.abs(wanted) < 50) expect(looks).toBeCloseTo(wanted, 5);
        }
  });

  it('puts the buddy in front, or the oldest friend', () => {
    for (const pots of POTS) {
      expect(placesFor(gardenWith(pots), family(9), 'friend-5').get('friend-5')).toBe(FRONT);
      expect(placesFor(gardenWith(pots), family(9), 'somebody-else').get('friend-0')).toBe(FRONT);
    }
  });

  it('needs only a few steps of everybody when the family gets one more pot', () => {
    for (const pots of [1, 2, 3]) {
      const [old, next] = [gardenWith(pots), gardenWith(pots + 1)];
      const stand = new Map([...placesFor(old, family(14))].map(([uid, spot]) => [uid, old.spots[spot]!]));
      const places = closestPlaces(next, stand, 'friend-0');
      expect(new Set(places.values()).size).toBe(14);
      expect(places.get('friend-0')).toBe(FRONT);
      const steps = [...places].map(([uid, spot]) => away(stand.get(uid)!, next.spots[spot]!));
      expect(steps.reduce((sum, step) => sum + step, 0) / 14, `from ${pots} pots`).toBeLessThan(0.7);
      expect(Math.max(...steps), `from ${pots} pots`).toBeLessThan(1.8);
    }
  });
});

describe('the picture of the garden', () => {
  const framed = Object.entries(SCREENS).flatMap(([name, screen]) =>
    POTS.map((pots) => {
      const garden = gardenWith(pots);
      const pose = poseOf(wholeGarden(garden, screen, MARGINS), screen, MARGINS);
      return { name: `${name}, ${pots} pots`, screen, garden, pose };
    }),
  );

  it('has everybody and everything in its free part, and fills it', () => {
    for (const { name, screen, garden, pose } of framed) {
      const free = freeArea(screen, MARGINS);
      const seen = cornersOf(garden).map((corner) => project(corner, pose, screen)!);
      const [xs, ys] = [seen.map(({ x }) => x), seen.map(({ y }) => y)];
      expect(Math.min(...xs), name).toBeGreaterThan(0);
      expect(Math.max(...xs), name).toBeLessThan(screen.width);
      expect(Math.min(...ys), name).toBeGreaterThan(free.y);
      // below the pots there is grass for one row of buttons
      expect(Math.max(...ys), name).toBeLessThan(free.y + free.height - 55);
      const fills = [(Math.max(...xs) - Math.min(...xs)) / free.width, (Math.max(...ys) - Math.min(...ys)) / 185];
      expect(Math.max(...fills), name).toBeGreaterThan(0.94);
    }
  });

  it('leaves room for a button of 56 points below every pot', () => {
    for (const [name, screen] of Object.entries(SCREENS))
      for (const pots of POTS) {
        const spots = potsOnScreen(pots, screen, MARGINS);
        expect(spots).toHaveLength(pots);
        for (const [i, { x, y }] of spots.entries()) {
          const where = `${name}, pot ${i} of ${pots}`;
          expect(x, where).toBeGreaterThan(28);
          expect(x, where).toBeLessThan(screen.width - 28);
          expect(y + 56, where).toBeLessThan(screen.height - MARGINS.bottom);
          if (i) expect(x - spots[i - 1]!.x, where).toBeGreaterThan(58);
        }
      }
  });

  /** Box around something that stands on the ground and looks at us, on the screen. */
  const boxOf = (
    { x, z }: { x: number; z: number },
    [low, high]: [number, number],
    half: number,
    pose: Pose,
    screen: Screen,
  ) => {
    const yaw = (pose.rotation[1] * Math.PI) / 180;
    const corner = (side: number, y: number) =>
      project([x + side * half * Math.cos(yaw), y, z - side * half * Math.sin(yaw)], pose, screen);
    const [a, b] = [corner(-1, low), corner(1, high)];
    // null = behind the camera
    return a && b
      ? { left: a.x, right: b.x, top: b.y, bottom: a.y, near: x * Math.sin(yaw) + z * Math.cos(yaw) }
      : null;
  };
  type Box = NonNullable<ReturnType<typeof boxOf>>;
  /** Share of a box that nothing in front of it covers. */
  const seenOf = (box: Box, things: readonly (Box | null)[]): number => {
    const covering = things.filter((thing) => thing !== null).filter(({ near }) => near > box.near + 0.001);
    let free = 0;
    for (let row = 0; row < 8; row++)
      for (let column = 0; column < 8; column++) {
        const x = box.left + ((column + 0.5) / 8) * (box.right - box.left);
        const y = box.top + ((row + 0.5) / 8) * (box.bottom - box.top);
        if (!covering.some((thing) => x > thing.left && x < thing.right && y > thing.top && y < thing.bottom)) free++;
      }
    return free / 64;
  };
  const potBoxes = (garden: Garden, pose: Pose, screen: Screen) =>
    garden.pots.flatMap((pot) => [
      boxOf(pot, [0, 0.55], 0.29, pose, screen),
      boxOf(pot, [0.66, 1.1], 0.23, pose, screen),
    ]);
  it('shows the face of every one of twelve friends, also behind flowers', () => {
    for (const { name, screen, garden, pose } of framed)
      for (let i = 0; i < 12; i++) {
        const spots = [...placesFor(garden, family(12, `family-${i}`)).values()].map((spot) => garden.spots[spot]!);
        const inFront = [
          ...spots.map((spot) => boxOf(spot, [0, 0.74], 0.37, pose, screen)),
          ...potBoxes(garden, pose, screen),
        ];
        for (const spot of spots) {
          const face = boxOf(spot, [0.2, 0.64], 0.26, pose, screen)!;
          const where = `${name}, somebody at ${spot.x.toFixed(1)} ${spot.z.toFixed(1)}`;
          expect(seenOf(face, inFront), where).toBeGreaterThan(0.33);
        }
      }
  });

  it('cuts no small thing in half with its edge', () => {
    for (const { name, screen, garden, pose } of framed)
      for (const { x, z, wide } of [...garden.mushrooms, BASKET, BALL]) {
        const { left, right } = boxOf({ x, z }, [0, 0.25], wide, pose, screen)!;
        const where = `${name}, at ${x} ${z}`;
        expect(left, where).toBeGreaterThan(0);
        expect(right, where).toBeLessThan(screen.width);
      }
  });

  it('looks past somebody who is in the way, and over a whole row', () => {
    const viewWith = (...others: Array<{ x: number; z: number; height: number }>) =>
      freeView(
        { x: 0, z: 0 },
        { tall: 0.74, wide: 0.7 },
        others.map((other) => ({ ...other, half: 0.34 })),
        3.4,
        SCREENS.phone!,
        MARGINS,
      );
    const straight = { yaw: 0, pitch: 15 };
    expect(viewWith()).toMatchObject(straight);
    const past = viewWith({ x: 0.1, z: 0.9, height: 0.75 });
    expect(Math.abs(past.yaw)).toBeGreaterThan(20);
    expect(past.pitch).toBe(15);
    const row = [-1.6, -0.8, 0, 0.8, 1.6].map((x) => ({ x, z: 0.9, height: 0.75 }));
    expect(viewWith(...row).pitch).toBeGreaterThan(30);
    // whoever stands behind it does not matter, and whoever stands behind us neither
    expect(viewWith({ x: 0, z: -0.9, height: 1.6 }, { x: 0, z: 4.2, height: 1.6 })).toMatchObject(straight);
    // but the camera never stands in somebody
    expect(viewWith({ x: 0, z: 3.5, height: 1.6 }).yaw).not.toBe(0);
  });

  it('shows whoever we look at from close by: all of it, large, and never behind somebody else', THOROUGH, () => {
    let views = 0;
    let others = 0;
    for (const [name, screen] of Object.entries(SCREENS))
      for (const pots of POTS)
        for (const [i, wide] of [0.6, 0.8, 1.1, 1.5, 1.85].entries()) {
          const garden = gardenWith(pots);
          const spots = [...placesFor(garden, family(14, `family-${i}`)).values()].map((spot) => garden.spots[spot]!);
          const tall = [0.59, 0.74, 0.89][i % 3]!;
          const { width, height } = closeUp({ tall, wide });
          const distance = fitDistance({ width, height }, FOV, screen, MARGINS, CLOSE_SHARE);
          const free = freeArea(screen, MARGINS);
          for (const spot of spots) {
            const around = [
              ...spots.filter((other) => other !== spot).map(({ x, z }) => ({ x, z, height: 0.74, half: 0.37 })),
              ...thingsInFront(garden, () => true),
            ];
            const view = freeView(spot, { tall, wide }, around, distance, screen, MARGINS);
            const shot = { target: [spot.x, tall * FACE, spot.z] as V3, ...view, distance, fov: FOV };
            const pose = poseOf(shot, screen, MARGINS);
            const box = boxOf(spot, [0, tall], wide / 2, pose, screen)!;
            const where = `${name}, ${pots} pots, ${wide} wide at ${spot.x.toFixed(1)} ${spot.z.toFixed(1)}`;
            expect(box.left, where).toBeGreaterThan(free.x);
            expect(box.right, where).toBeLessThan(free.x + free.width);
            expect(box.top, where).toBeGreaterThan(free.y);
            expect(box.bottom, where).toBeLessThan(free.y + free.height);
            expect(
              Math.max((box.right - box.left) / free.width, (box.bottom - box.top) / free.height),
              where,
            ).toBeGreaterThan(0.4);
            const inFront = [
              ...spots.filter((other) => other !== spot).map((other) => boxOf(other, [0, 0.74], 0.37, pose, screen)),
              ...potBoxes(garden, pose, screen),
              ...[BASKET, BALL].map((thing) => boxOf(thing, [0, thing.tall], thing.wide, pose, screen)),
            ];
            const face = boxOf(spot, [tall * 0.3, tall * 0.9], wide * 0.35, pose, screen)!;
            expect(seenOf(face, inFront), where).toBeGreaterThan(0.7);
            // the picture belongs to this friend, not to the back of somebody else, also around the buttons at the bottom
            const picture = { left: 0, right: screen.width, top: free.y, bottom: screen.height };
            const ours = seenOf({ ...picture, near: box.near }, inFront);
            expect(ours, where).toBeGreaterThan(0.45);
            others += 1 - ours;
            views++;
            // the camera stands in nobody
            const [x, , z] = pose.position;
            for (const other of around)
              if (other.height > pose.position[1] - 0.2)
                expect(away(other, { x, z }), where).toBeGreaterThan(other.half);
            // and nobody sees where the lawn ends
            for (const corner of [0, screen.width]) {
              const [grassX, , grassZ] = groundAt(corner, screen.height, pose, screen)!;
              expect(fromMiddle(grassX, grassZ), where).toBeLessThan(0.95);
            }
          }
        }
    // somebody at the edge is cosy, a back that fills the corner is not
    expect(others / views).toBeLessThan(0.145);
  });
});

describe('who is at home', () => {
  const friend = (i: number, more: Partial<Creature> = {}): Creature =>
    ({ uid: `c${i}`, speciesId: 'snoozle', metAt: i * 1_000, origin: 'walk', ...more }) as unknown as Creature;
  const home = (list: Creature[], buddy: string | null = null, team: string[] = []) => ({
    creatures: Object.fromEntries(list.map((one) => [one.uid, one])),
    buddy,
    team,
  });
  const DAY = '2026-05-30';

  it('shows everybody of a small family, the oldest friend first', () => {
    expect(guestsOf(home([]), 14, DAY)).toEqual([]);
    expect(guestsOf(home([friend(7)]), 14, DAY)).toHaveLength(1);
    expect(guestsOf(home([friend(3), friend(1), friend(2)]), 14, DAY).map(({ uid }) => uid)).toEqual([
      'c1',
      'c2',
      'c3',
    ]);
  });

  it('gives three hundred friends their turns, and never leaves out the dearest', () => {
    const many = Array.from({ length: 300 }, (_, i) => friend(i, i === 77 ? { favourite: true } : {}));
    const state = home(many, 'c40', ['c10', 'c11', 'c12']);
    const seen = (day: string, focus?: string): string[] => guestsOf(state, 14, day, focus).map(({ uid }) => uid);
    expect(seen(DAY)).toHaveLength(14);
    expect(seen(DAY)).toEqual(seen(DAY));
    for (const uid of ['c40', 'c10', 'c11', 'c12', 'c77', 'c299', 'c298', 'c297']) expect(seen(DAY)).toContain(uid);
    expect(seen('2026-05-31')).not.toEqual(seen(DAY));
    expect(seen(DAY, 'c150')).toContain('c150');
    const loved = home(many.map((one) => ({ ...one, favourite: true })));
    expect(guestsOf(loved, 14, DAY).map(({ uid }) => uid)).toContain('c299');
    const month = new Set(Array.from({ length: 60 }, (_, i) => seen(`day-${i}`)).flat());
    expect(month.size).toBeGreaterThan(180);
  });

  it('shows nobody of whom this version of the game has never heard', () => {
    const { creatures } = home([friend(1), friend(2, { speciesId: 'comes-next-year' }), friend(3)]);
    expect(Object.keys(knownOf(creatures, content))).toEqual(['c1', 'c3']);
  });

  it('knows who climbed out of a pot, who came from the side, and who moves away', () => {
    const before = atHome([friend(1), friend(2)]);
    const next = changed(before, [friend(2), friend(3, { origin: 'seed' }), friend(4)], [7]);
    expect(next.map(({ friend: { uid }, comes, leaves }) => [uid, comes, leaves])).toEqual([
      ['c1', 'here', true],
      ['c2', 'here', false],
      ['c3', 7, false],
      ['c4', 'aside', false],
    ]);
    expect(changed(next, [friend(1), friend(2), friend(3), friend(4)], []).every(({ leaves }) => !leaves)).toBe(true);
  });

  it('sends most of them to bed at night, and friends of the night by day', () => {
    const uids = family(60);
    const asleep = (part: 'day' | 'dusk' | 'night', daypart?: 'night') =>
      uids.filter((uid) => sleepsAt(part, daypart ? { daypart } : {}, uid, DAY)).length;
    expect(asleep('day')).toBe(0);
    expect(asleep('dusk')).toBe(0);
    expect(asleep('night')).toBeGreaterThan(40);
    expect(asleep('night')).toBeLessThan(60);
    expect(asleep('night', 'night')).toBe(0);
    expect(asleep('day', 'night')).toBe(60);
  });
});

describe('what they do all day', () => {
  const STEP = 1 / 20;
  interface Play {
    garden: Garden;
    people: Dweller[];
    buddy?: string;
    calm?: boolean;
    seed?: string;
    /** Where the camera stands. */
    eyes?: () => Point | null;
  }
  /** A garden with real walking, but without a picture. */
  function open({ garden, people, buddy, calm = false, seed = 'test', eyes }: Play) {
    let time = 0;
    const life = createLife(seeded(seed), () => garden, eyes);
    const spots = placesFor(
      garden,
      people.map(({ uid }) => uid),
      buddy,
    );
    life.people(people, spots, buddy ?? null);
    life.quiet(calm);
    const pilots = new Map(
      people.map(({ uid, pace }) => [uid, createPilot(garden.spots[spots.get(uid)!]!, { speed: pace, turn: 320 })]),
    );
    const log: Array<Idea & { time: number }> = [];
    return {
      life,
      pilots,
      log,
      /** `each` is called in every frame with those who are walking. */
      play(seconds: number, each: (walking: string[]) => void = () => {}): void {
        for (const end = time + seconds; time < end; time += STEP) {
          for (const idea of life.step(STEP)) {
            log.push({ ...idea, time });
            if (idea.do === 'walk') pilots.get(idea.uid)!.go(idea.to);
          }
          each([...pilots].filter(([, pilot]) => pilot.step(STEP)).map(([uid]) => uid));
        }
      },
    };
  }
  /** Every third one is as wide as a sofa. */
  const awake = (count: number): Dweller[] =>
    family(count).map((uid, i) => ({ uid, sleepy: false, pace: 0.67, wide: elbowOf(i % 3 === 2 ? 1.5 : 0.74) }));

  it('is never a crowd of statues, and nobody walks through anybody or anything', THOROUGH, () => {
    const deeds = new Set<Idea['do']>();
    for (const [pots, count] of [
      [1, 1],
      [2, 5],
      [3, 12],
      [4, MOST_FRIENDS],
    ] as const) {
      const garden = gardenWith(pots);
      const people = awake(count);
      const { life, pilots, log, play } = open({ garden, people, buddy: 'friend-0', seed: `${count}` });
      const name = `${count} friends, ${pots} pots`;
      const at = (uid: string) => pilots.get(uid)!.at;
      const wide = new Map(people.map((one) => [one.uid, one.wide]));
      play(300, (walking) => {
        expect(walking.length, name).toBeLessThanOrEqual(MOST_WALKERS);
        for (const uid of walking) {
          for (const other of pilots.keys()) {
            const room = wide.get(uid)! + wide.get(other)! - 0.08;
            if (other !== uid && away(at(uid), at(other)) < room) throw new Error(`${name}: ${uid} runs into ${other}`);
          }
          for (const thing of garden.things)
            if (away(at(uid), thing) < thing.wide + 0.2) throw new Error(`${name}: ${uid} walks through something`);
        }
        const spots = [...life.spots.values()];
        if (new Set(spots).size < spots.length) throw new Error(`${name}: two want the same place`);
      });
      for (const { uid } of people) {
        const mine = log.filter((idea) => idea.uid === uid).map(({ time }) => time);
        const longest = Math.max(...[...mine, 300].map((time, i) => time - (mine[i - 1] ?? 0)));
        expect(longest, `${name}: ${uid} does nothing`).toBeLessThan(90);
      }
      for (const idea of log) deeds.add(idea.do);
    }
    expect(deeds).toEqual(new Set(['walk', 'look', 'play', 'hop', 'trick', 'doze', 'wake', 'hearts']));
  });

  it('sends the buddy to the front to say hello, and home again', () => {
    const garden = gardenWith(3);
    const { pilots, play } = open({ garden, people: awake(8), buddy: 'friend-3' });
    let hello = 0;
    let home = 0;
    play(120, () => {
      const { at } = pilots.get('friend-3')!;
      if (away(at, garden.greeting) < 0.1) hello++;
      else if (hello > 0 && away(at, garden.spots[FRONT]!) < 0.1) home++;
    });
    expect(hello * STEP).toBeGreaterThan(3);
    expect(home).toBeGreaterThan(0);
  });

  it('is quiet when somebody wants it calm: they look about and breathe', () => {
    const { log, play } = open({ garden: gardenWith(2), people: awake(10), calm: true });
    play(120);
    expect(log.length).toBeGreaterThan(20);
    expect(new Set(log.map((idea) => idea.do))).toEqual(new Set(['look']));
  });

  it('waits in peace as long as nobody lives there, and welcomes the first friend', () => {
    const garden = gardenWith(1);
    expect(guestsOf({ creatures: {}, buddy: null, team: [] }, MOST_FRIENDS, '2026-05-30')).toEqual([]);
    const { life, log, play } = open({ garden, people: [] });
    play(60);
    expect(log).toEqual([]);
    life.people(awake(1), placesFor(garden, family(1)), null);
    expect(life.where('friend-0')).toEqual({ x: garden.spots[FRONT]!.x, z: garden.spots[FRONT]!.z });
  });

  it('lets sleepers sleep', () => {
    const people = awake(9).map((who, i) => ({ ...who, sleepy: i > 1 }));
    const { life, log, play } = open({ garden: gardenWith(3), people });
    expect(life.asleep).toHaveLength(7);
    play(120);
    expect(new Set(log.map(({ uid }) => uid))).toEqual(new Set(['friend-0', 'friend-1']));
    expect(life.asleep).toEqual(expect.arrayContaining(people.slice(2).map(({ uid }) => uid)));
  });

  it('stays with us when we look at it, awake and glad, until we look away', () => {
    const people = awake(9).map((who) => ({ ...who, sleepy: who.uid === 'friend-4' }));
    const { life, pilots, log, play } = open({ garden: gardenWith(3), people });
    play(20);
    const { x, z } = pilots.get('friend-4')!.at;
    life.watch('friend-4');
    play(40);
    const ideas = log.filter(({ uid }) => uid === 'friend-4');
    const deeds = ideas.filter((idea) => idea.do !== 'look');
    expect(deeds.slice(0, 2)).toMatchObject([{ do: 'wake' }, { do: 'play', clip: 'wave' }]);
    expect(deeds.length).toBeGreaterThan(5);
    // it follows us with its eyes in every frame, wherever the camera goes, except for a glance at a friend
    const looks = ideas.filter((idea) => idea.do === 'look');
    const atUs = looks.filter((idea) => idea.at === 'us');
    expect(looks[0]).toMatchObject({ at: 'us' });
    expect(atUs.length).toBeGreaterThan((40 / STEP) * 0.7);
    expect(looks.length).toBeGreaterThan(atUs.length);
    expect(pilots.get('friend-4')!.at).toMatchObject({ x, z });

    life.watch(null);
    const start = log.length;
    play(30);
    expect(life.asleep).toContain('friend-4');
    expect(log.slice(start).filter(({ uid }) => uid === 'friend-4').length).toBeLessThan(5);
  });

  it('sends nobody into the picture of a friend that we look at', () => {
    const { life, pilots, log, play } = open({ garden: gardenWith(3), people: awake(10), buddy: 'friend-0' });
    play(8);
    const at = { ...pilots.get('friend-3')!.at };
    const near = (): string[] => [...pilots].filter(([, { goal }]) => away(goal, at) < 1.4).map(([uid]) => uid);
    const before = near();
    life.watch('friend-3');
    const start = log.length;
    play(240);
    expect(near().filter((uid) => !before.includes(uid))).toEqual([]);
    expect(log.slice(start).filter((idea) => idea.do === 'walk').length).toBeGreaterThan(5);
  });

  it('lets nobody step between our eyes and a friend that we look at', THOROUGH, () => {
    /** Metres from here to the line between two places. */
    const beside = ({ x, z }: Point, a: Point, b: Point): number => {
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const share = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      return Math.hypot(a.x + dx * share - x, a.z + dz * share - z);
    };
    let walks = 0;
    for (let i = 0; i < 20; i++) {
      let us: Point | null = null;
      const people = awake(5 + (i % 3) * 4);
      const { life, pilots, log, play } = open({ garden: gardenWith(3), people, seed: `look ${i}`, eyes: () => us });
      play(10 + i);
      const star = pilots.get(`friend-${i % 5}`)!;
      const others = [...pilots].filter(([, pilot]) => pilot !== star);
      life.watch(`friend-${i % 5}`);
      us = { x: star.goal.x + ((i % 5) - 2) * 0.7, z: star.goal.z + 3.3 };
      // whoever is on the way may finish it
      play(6);
      const eyes = us;
      const gaps = (): number[] => others.map(([, { at }]) => beside(at, star.at, eyes));
      const before = gaps();
      const start = log.length;
      play(60, () => {
        for (const [who, gap] of gaps().entries())
          if (gap < Math.min(0.5, before[who]! - 0.05)) throw new Error(`${i}: ${others[who]![0]} is in the picture`);
      });
      walks += log.slice(start).filter((idea) => idea.do === 'walk').length;
    }
    // life goes on around them
    expect(walks).toBeGreaterThan(60);
  });

  it('lets a new friend stand in its pot for a while, and out at once when the pot is needed', () => {
    const garden = gardenWith(3);
    const pot = garden.pots[1]!;
    for (const needed of [false, true]) {
      const people = awake(6);
      const { life, pilots, play } = open({ garden, people });
      play(5);
      pilots.get('friend-5')!.jump(pot);
      life.arrives('friend-5', 5, pot);
      life.watch('friend-5');
      play(12);
      expect(away(pilots.get('friend-5')!.at, pot)).toBeLessThan(0.05);
      if (needed) life.clear(pot);
      else life.watch(null);
      play(needed ? 6 : 25);
      expect(away(pilots.get('friend-5')!.at, pot)).toBeGreaterThan(0.7);
    }
  });

  it('finds a way around a friend, and a gate for everybody who visits or moves away', () => {
    const garden = gardenWith(3);
    const [from, to] = [
      { ...garden.spots.find(({ x, z }) => x < -1.2 && z < -1 && z > -1.6)!, wide: 0.24 },
      { x: 1.42, z: -1.3, wide: 0.24 },
    ];
    const others = garden.spots
      .filter((spot) => away(spot, { x: -0.48, z: -1.3 }) < 0.2)
      .map((spot) => ({ ...spot, wide: 0.24 }));
    expect(wayTo(from, to, garden, [])).toHaveLength(1);
    expect(wayTo(from, to, garden, others)).toHaveLength(2);
    expect(wayTo(from, to, garden, [to])).toBeNull();
    for (const pots of POTS)
      for (const spot of gardenWith(pots).spots) {
        const gate = gateFor({ ...spot, wide: 0.24 }, gardenWith(pots), []);
        expect(Math.abs(gate.x)).toBeGreaterThan(3.3);
        expect(wayTo({ ...gate, wide: 0.24 }, spot, gardenWith(pots), []), `${spot.x} ${spot.z}`).toEqual([spot]);
      }
  });
});

describe('furniture of the garden', () => {
  const THEME = content.realms[0]!.theme;
  const PIECES = {
    stall: [stall(THEME.accent, '#fff3df'), 4_000],
    'photo spot': [photoSpot(THEME.accent), 4_000],
    'dressing screen': [dressingScreen(THEME.accent), 4_000],
    blanket: [blanket(THEME.accent), 2_000],
    mushrooms: [mushrooms(), 1_500],
    'seed bed': [seedBed(), 400],
    sprout: [seedling(false), 1_000],
    bud: [seedling(true), 2_500],
    star: [dreamStar(), 100],
    'wing of a butterfly': [butterflyWing('#ffc94d'), 600],
    butterfly: [butterflyBody(), 300],
  } as const;
  for (const [name, [kit, most]] of Object.entries(PIECES))
    it(`${name}: closed, looks outwards, and small enough`, () => {
      expect(volume(kit)).toBeGreaterThan(0);
      expect(agreement(kit)).toBeGreaterThan(0.95);
      expect(trianglesOf(kit).length).toBeLessThanOrEqual(most);
    });

  it('stands on a lawn that is green in every globe, by day and at night', THOROUGH, () => {
    const lawns = content.realms.flatMap(({ id, theme }) => [
      { id, theme, grass: GRASS.day },
      { id: `${id} at night`, theme: nightDress(theme), grass: GRASS.night },
    ]);
    for (const { id, theme, grass } of lawns) {
      const part = meadow(theme, grass).document('meadow').meshes[0]!.parts[0]!;
      let inside = 0;
      let green = 0;
      const total = { red: 0, green: 0 };
      for (let i = 0; i < part.positions.length / 3; i++) {
        const [x, y, z] = [part.positions[i * 3]!, part.positions[i * 3 + 1]!, part.positions[i * 3 + 2]!];
        // the bare lawn, without stones and flowers
        if (Math.hypot(x, z - 0.2) > 2.5 || y > 0.012) continue;
        const [r, g, b] = [part.colors![i * 4]!, part.colors![i * 4 + 1]!, part.colors![i * 4 + 2]!];
        inside++;
        if (g > r && g > b) green++;
        total.red += r;
        total.green += g;
      }
      expect(inside, id).toBeGreaterThan(200);
      expect(green / inside, id).toBeGreaterThan(0.9);
      // the warm light takes some of the green away: 1.3 is dry grass in the picture
      expect(total.green / total.red, id).toBeGreaterThan(1.38);
    }
  });
});

describe('light of the garden', () => {
  const brightness = (hex: string): number =>
    [1, 3, 5].reduce((sum, i) => sum + Number.parseInt(hex.slice(i, i + 2), 16), 0) / 3;
  it('grows darker in the evening, also the curtain in front of it', () => {
    for (const { id, theme } of content.realms) {
      const [day, dusk, night] = (['day', 'dusk', 'night'] as const).map((part) =>
        brightness(gardenMood(theme, part).fog.color),
      );
      expect(day, id).toBeGreaterThan(dusk!);
      expect(dusk, id).toBeGreaterThan(night!);
    }
  });
});

describe('butterflies', () => {
  it('fly from place to place without jumps, and stay over the grass', () => {
    const perches = perchesOf(gardenWith(3));
    for (const i of [0, 1, 2]) {
      let before: V3 | null = null;
      let highest = 0;
      for (let time = 0; time < 90; time += 1 / 30) {
        const { at } = flight(i, time, perches);
        expect(at[1]).toBeGreaterThan(0.1);
        if (before) expect(Math.hypot(at[0] - before[0], at[1] - before[1], at[2] - before[2])).toBeLessThan(0.12);
        before = at;
        highest = Math.max(highest, at[1]);
      }
      expect(highest).toBeGreaterThan(0.9);
      expect(flight(i, 5, perches, true).at).toEqual(flight(i, 50, perches, true).at);
    }
  });

  it('hide nobody, however close to our eyes they fly', () => {
    const eye: V3 = [0.5, 1, 4];
    const onTheScreen = (far: number): number => sizeSeenFrom(eye, [0.5, 1, 4 - far]) / far;
    for (const far of [0.2, 1, 3, 5.9]) expect(onTheScreen(far)).toBeCloseTo(onTheScreen(6));
    expect(sizeSeenFrom(eye, [0.5, 1, -6])).toBe(1);
  });
});
