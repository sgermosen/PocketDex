import { describe, expect, it } from 'vitest';
import type { Permission } from '../../src/contracts/services.ts';
import type { ArMode } from '../../src/contracts/stage.ts';
import type { Pose2 } from '../../src/stage/actors/pilot.ts';
import type { EntranceTools } from '../../src/stage/ar/entrance.ts';
import { createEntrance } from '../../src/stage/ar/entrance.ts';
import type { Eye, FoundAnchor, Plane } from '../../src/stage/ar/floor.ts';
import { arcOf, floatTo, fromPlace, planeOf, spotFor, tableFor } from '../../src/stage/ar/floor.ts';
import type { Room } from '../../src/stage/ar/room.ts';
import {
  createRoom,
  NOTHING_FOUND_MS,
  RESTLESS_MS,
  SURE_MS,
  SURE_OF_THE_CARPET_MS,
  WALKED_MS,
} from '../../src/stage/ar/room.ts';
import { SNOW } from '../../src/stage/effects/recipes.ts';

describe('what is asked before the camera opens', () => {
  interface Wishes {
    feet: Array<{ calm: boolean; tooFast: boolean }>;
    camera: Permission;
    phoneSays: Permission;
    settings: boolean;
    grownUp: boolean;
    android: boolean;
    known: boolean;
    google: boolean;
    clear: boolean;
    /** The answers one after the other. The last one stays. */
    covered: boolean[];
  }
  const STANDS = { calm: true, tooFast: false };

  function door(wishes: Partial<Wishes> = {}) {
    const now: Wishes = {
      feet: [STANDS],
      camera: 'granted',
      phoneSays: 'granted',
      settings: true,
      grownUp: true,
      android: false,
      known: false,
      google: true,
      clear: true,
      covered: [false],
      ...wishes,
    };
    const asked: string[] = [];
    const answer = async <T>(what: string, value: T): Promise<T> => {
      asked.push(what);
      return value;
    };
    const tools: EntranceTools = {
      sunIsCovered: () => (now.covered.length > 1 ? now.covered.shift()! : now.covered[0]!),
      // the last one stays
      feet: () => (now.feet.length > 1 ? now.feet.shift()! : now.feet[0]!),
      note: (why) => void asked.push(`note ${why}`),
      camera: {
        status: async () => now.camera,
        request: async () => {
          now.camera = now.phoneSays;
          return answer('phone', now.phoneSays);
        },
      },
      explainCamera: () => answer('camera', undefined),
      offerSettings: () => answer('settings?', now.settings),
      openSettings: () => void asked.push('settings'),
      askGrownUp: () => answer('grown-up', now.grownUp),
      google: now.android
        ? {
            known: async () => now.known,
            explain: () => answer('google', now.google),
            remember: async () => {
              now.known = true;
            },
          }
        : null,
      safety: () => answer('safety', now.clear),
    };
    return { asked, now, enter: createEntrance(tools).enter };
  }

  it('asks everything once, in this order, and the safety sentences last', async () => {
    const { asked, enter } = door({ camera: 'unasked', android: true });
    expect(await enter()).toBe(true);
    expect(asked).toEqual(['camera', 'phone', 'grown-up', 'google', 'safety']);
  });

  it('says the safety sentences every time, also when everything else is known', async () => {
    const { asked, enter } = door({ camera: 'unasked', android: true });
    await enter();
    asked.length = 0;
    expect(await enter()).toBe(true);
    expect(asked).toEqual(['safety']);
    expect(await enter()).toBe(true);
    expect(asked).toEqual(['safety', 'safety']);
  });

  it('never opens without them, neither the first nor the second time', async () => {
    const { now, enter } = door({ clear: false });
    expect(await enter()).toBe(false);
    now.clear = true;
    expect(await enter()).toBe(true);
    now.clear = false;
    expect(await enter()).toBe(false);
  });

  it('opens for nobody who walks or drives', async () => {
    const walks = door({ feet: [{ calm: false, tooFast: false }] });
    expect(await walks.enter()).toBe(false);
    expect(walks.asked).toEqual(['note stand']);
    const drives = door({ feet: [{ calm: false, tooFast: true }] });
    expect(await drives.enter()).toBe(false);
    expect(drives.asked).toEqual(['note fast']);
  });

  it('stays closed while the moon covers the sun, and asks for nothing else then', async () => {
    const covered = door({ covered: [true], camera: 'unasked', android: true, feet: [{ calm: false, tooFast: true }] });
    expect(await covered.enter()).toBe(false);
    expect(covered.asked).toEqual(['note eclipse']);
    const begins = door({ covered: [false, true] });
    expect(await begins.enter()).toBe(false);
    expect(begins.asked).toEqual(['safety', 'note eclipse']);
  });

  it('looks at the feet once more after everything was read', async () => {
    const { asked, enter } = door({ feet: [STANDS, { calm: false, tooFast: false }] });
    expect(await enter()).toBe(false);
    expect(asked).toEqual(['safety', 'note stand']);
  });

  it('takes the no of the phone, and does not ask again in the same moment', async () => {
    const { asked, enter } = door({ camera: 'unasked', phoneSays: 'denied' });
    expect(await enter()).toBe(false);
    expect(asked).toEqual(['camera', 'phone']);
  });

  it('shows the way to the settings only to a grown-up', async () => {
    const child = door({ camera: 'denied', grownUp: false });
    expect(await child.enter()).toBe(false);
    expect(child.asked).toEqual(['settings?', 'grown-up']);
    const parent = door({ camera: 'denied' });
    expect(await parent.enter()).toBe(false);
    expect(parent.asked).toEqual(['settings?', 'grown-up', 'settings']);
    const later = door({ camera: 'denied', settings: false });
    expect(await later.enter()).toBe(false);
    expect(later.asked).toEqual(['settings?']);
  });

  it('shows Google’s sentence again until a grown-up has gone on', async () => {
    const { asked, now, enter } = door({ android: true, google: false });
    expect(await enter()).toBe(false);
    now.grownUp = false;
    expect(await enter()).toBe(false);
    expect(asked).toEqual(['grown-up', 'google', 'grown-up']);
    Object.assign(now, { grownUp: true, google: true });
    expect(await enter()).toBe(true);
  });

  it('says it when the phone has no camera for us', async () => {
    const { asked, enter } = door({ camera: 'unavailable' });
    expect(await enter()).toBe(false);
    expect(asked).toEqual(['note broken']);
  });
});

const anchor = (change: Partial<FoundAnchor> = {}): FoundAnchor => ({
  anchorId: 'floor',
  type: 'plane',
  position: [0, 0, -1],
  center: [0, 0, 0],
  rotation: [0, 0, 0],
  width: 4,
  height: 4,
  alignment: 'HorizontalUpward',
  ...change,
});
const plane = (change?: Partial<FoundAnchor>): Plane => planeOf(anchor(change))!;
/** 1.1 m above the floor. down = degrees below the horizon. */
const looking = (down: number, yaw = 0): Eye => {
  const [a, b] = [(down * Math.PI) / 180, (yaw * Math.PI) / 180];
  return { position: [0, 1.1, 0], forward: [Math.sin(b) * Math.cos(a), -Math.sin(a), -Math.cos(b) * Math.cos(a)] };
};
const WISH = { near: 0.8, far: 2.5, wish: 1.2, space: 0.5 };

describe('where somebody can stand', () => {
  it('knows floors and tables, but no walls, no ceilings and no pictures', () => {
    expect(planeOf(anchor({ alignment: 'Horizontal' }))).not.toBeNull();
    expect(planeOf(anchor({ alignment: 'Vertical' }))).toBeNull();
    expect(planeOf(anchor({ alignment: 'HorizontalDownward' }))).toBeNull();
    expect(planeOf(anchor({ type: 'image' }))).toBeNull();
    expect(planeOf(anchor({ width: 0 }))).toBeNull();
  });

  it('turns the middle of a surface with it, also when the engine writes the same turn in another way', () => {
    const quarter = plane({ position: [1, 0, 0], center: [1, 0, 0], rotation: [0, 90, 0] });
    expect(quarter.middle.map((v) => Math.round(v * 1000) / 1000 + 0)).toEqual([1, 0, -1]);
    const [plain, twisted] = [
      plane({ center: [0.3, 0, 0.5], rotation: [0, 150, 0] }),
      plane({ center: [0.3, 0, 0.5], rotation: [180, 30, 180] }),
    ];
    plain.middle.forEach((v, i) => expect(twisted.middle[i]).toBeCloseTo(v, 6));
  });

  it('takes the place that the middle of the picture meets', () => {
    const spot = spotFor([plane()], looking(40), WISH)!;
    expect(spot.position[0]).toBeCloseTo(0);
    expect(spot.position[2]).toBeCloseTo(-1.1 / Math.tan((40 * Math.PI) / 180));
    // it looks at the phone
    expect(spot.yaw).toBeCloseTo(0);
  });

  it('takes the usual distance when the phone looks at the wall, or at its own feet', () => {
    expect(spotFor([plane()], looking(0), WISH)!.position[2]).toBeCloseTo(-1.2);
    expect(spotFor([plane()], looking(80), WISH)!.position[2]).toBeCloseTo(-1.2);
    expect(spotFor([plane()], looking(0), { ...WISH, wish: 2 })!.position[2]).toBeCloseTo(-2);
  });

  it('turns to the phone wherever that is', () => {
    const { yaw, position } = spotFor([plane()], looking(40, 70), WISH)!;
    const back = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
    const away = Math.hypot(position[0], position[2]);
    expect(back[0]).toBeCloseTo(-position[0] / away);
    expect(back[1]).toBeCloseTo(-position[2] / away);
  });

  it('puts nobody on a surface that is too small, behind us, too far or in front of the nose', () => {
    expect(spotFor([plane({ width: 0.3 })], looking(40), WISH)).toBeNull();
    expect(spotFor([plane({ position: [0, 0, 3], height: 1 })], looking(40), WISH)).toBeNull();
    expect(spotFor([plane({ position: [0, 0, -6], height: 2 })], looking(20), WISH)).toBeNull();
    expect(spotFor([plane({ position: [0, 1, -1] })], looking(5), WISH)).toBeNull();
    expect(spotFor([], looking(40), WISH)).toBeNull();
  });

  it('keeps room up to the edge', () => {
    const spot = spotFor([plane({ position: [0, 0, -1], width: 1, height: 1 })], looking(38), WISH)!;
    expect(spot.position[2]).toBeCloseTo(-1.25);
  });

  it('prefers the table over the floor behind it when somebody looks at the table', () => {
    const table = plane({ anchorId: 'table', position: [0, 0.45, -1.3], width: 0.8, height: 0.6 });
    expect(spotFor([plane(), table], looking(27), WISH)!.position[1]).toBe(0.45);
    // and the floor when one looks past the table
    expect(spotFor([plane(), table], looking(40, 60), WISH)!.position[1]).toBe(0);
  });

  it('finds the way back from the room to the place', () => {
    const spot = { position: [1, 0, 1] as [number, number, number], yaw: 90 };
    // +z of the place points to +x of the room now
    const { x, z } = fromPlace(spot, [2, 0, 1]);
    expect(x).toBeCloseTo(0);
    expect(z).toBeCloseTo(1);
  });

  it('moves big friends together until they fit into the picture, the outer ones a step back', () => {
    const [left, middle, right] = arcOf([0.7, 0.7, 0.7], 2.5) as [Pose2, Pose2, Pose2];
    expect(middle).toMatchObject({ x: expect.closeTo(0), z: expect.closeTo(0) });
    for (const one of [left, right]) {
      expect(one.z).toBeLessThan(-0.25);
      // half a friend may reach over the edge of what 17 degrees see, but its face does not
      expect(Math.abs(one.x) / (2.5 - one.z)).toBeLessThan(Math.tan((14 * Math.PI) / 180));
    }
    expect(left.x).toBeCloseTo(-right.x);
  });

  it('lets three friends stand on an arc, all at the same distance, and all looking at the phone', () => {
    const arc = arcOf([0.4, 0.4, 0.4], 2.5);
    expect(arc[1]).toMatchObject({ x: expect.closeTo(0), z: expect.closeTo(0) });
    for (const { x, z, yaw } of arc) {
      expect(Math.hypot(x, z - 2.5)).toBeCloseTo(2.5);
      expect(Math.tan((yaw * Math.PI) / 180)).toBeCloseTo(-x / (2.5 - z));
    }
    expect(arc[0]!.x).toBeLessThan(-0.4);
    expect(arcOf([0.5], 1.5)).toEqual([{ x: 0, z: 0, yaw: expect.closeTo(0) }]);
  });
});

describe('the great moment on the carpet', () => {
  const SMALL = 0.3;
  const down = (phone: number, away: number, middle: number) => (Math.atan2(phone - middle, away) * 180) / Math.PI;

  it('brings the friend nearer and higher in the picture, on the way to whoever holds the phone', () => {
    const [x, y, z] = floatTo({ x: 0, z: 0 }, { x: 1.2, y: 1.2, z: 1.6 }, SMALL);
    const away = Math.hypot(1.2 - x, 1.6 - z);
    expect(away).toBeCloseTo(1.24, 2);
    expect(x / z).toBeCloseTo(1.2 / 1.6, 3);
    expect(down(1.2, 2, SMALL / 2) - down(1.2, away, y + SMALL / 2)).toBeCloseTo(9, 1);
  });

  it('never comes into the face of a small child who kneels before it', () => {
    const [x, y, z] = floatTo({ x: 0.1, z: 0 }, { x: 0.1, y: 0.5, z: 0.8 }, SMALL);
    expect([x, z]).toEqual([0.1, 0]);
    expect(y).toBeGreaterThan(0);
    expect(y + SMALL).toBeLessThan(0.7);
  });

  it('stays under the ceiling when somebody stands on a chair, and in its place when the phone is right above it', () => {
    expect(floatTo({ x: 0, z: 0 }, { x: 0, y: 2.6, z: 1.5 }, SMALL)[1]).toBeLessThanOrEqual(0.9);
    expect(floatTo({ x: 0, z: 0 }, { x: 0, y: 1.2, z: 0 }, SMALL).every(Number.isFinite)).toBe(true);
  });
});

describe('where the globe can stand', () => {
  const table = (change?: Partial<FoundAnchor>): Plane =>
    plane({ anchorId: 'table', position: [0, 0.45, -1.1], width: 0.8, height: 0.6, ...change });

  it('takes the table, also when the phone looks at the carpet in front of it', () => {
    // its foot does not hang over the edge, which is 80 centimetres away
    const found = tableFor([plane(), table()], looking(32))!;
    expect(found.raised).toBe(true);
    expect(found.spot.position[1]).toBe(0.45);
    expect(found.spot.position[2]).toBeCloseTo(-1.04, 2);
    expect(tableFor([table(), plane()], looking(50))).toMatchObject({ raised: true });
  });

  it('is fine with the carpet when there is no table', () => {
    const found = tableFor([plane()], looking(40))!;
    expect(found.raised).toBe(false);
    expect(found.spot.position[1]).toBe(0);
  });

  it('cannot know yet whether the only surface is a table', () => {
    expect(tableFor([table()], looking(32))).toMatchObject({ raised: false });
  });

  it('leaves a shelf alone that is too small, a step, and a table at the other end of the room', () => {
    expect(tableFor([plane(), table({ width: 0.39 })], looking(32))).toMatchObject({ raised: false });
    expect(tableFor([plane(), table({ position: [0, 0.2, -1] })], looking(32))).toMatchObject({ raised: false });
    expect(tableFor([plane(), table({ position: [0, 0.45, -3.5] })], looking(32))).toMatchObject({ raised: false });
    expect(tableFor([table({ width: 0.39 })], looking(32))).toBeNull();
  });

  it('keeps its foot on the table where that is possible, and takes a table of 40 centimetres as well', () => {
    const { spot } = tableFor([plane(), table({ position: [0, 0.45, -1.6] })], looking(32))!;
    expect(spot.position[2]).toBeCloseTo(-1.6 + 0.3 - 0.24);
    const small = tableFor([plane(), table({ width: 0.4, height: 0.4 })], looking(32))!;
    expect(small).toMatchObject({ raised: true, spot: { position: [0, 0.45, -1.1] } });
  });

  it('finds nothing where nothing is', () => {
    expect(tableFor([], looking(32))).toBeNull();
    expect(tableFor([plane({ position: [0, 0, 4], height: 1 })], looking(32))).toBeNull();
  });

  it('lets no flake of snow fall through the glass', () => {
    const [tall, glass, middle] = [0.3, 0.2, 0.124];
    for (const { room = [0, 0, 0], height = 0.5, speed, life, size, sprite } of SNOW) {
      const [low, high] = speed;
      const half = Math.max(...size) / 2;
      for (const t of [0, life[1]])
        for (const v of [low, high])
          for (const up of [-1, 1]) {
            const x = (room[0] + Math.abs(v[0]) * t + half) * tall;
            const z = (room[2] + Math.abs(v[2]) * t + half) * tall;
            const y = height * tall + (up * (room[1] + half) + v[1] * t) * tall;
            // a flake is a leaf that turns, so its corner may touch
            expect(Math.hypot(x, z, y - middle), `${sprite} after ${t} s`).toBeLessThan(glass * 1.02);
          }
    }
    // three seconds, and then it lies still
    expect(Math.max(...SNOW.map(({ over = 0, life }) => over + life[1]))).toBeCloseTo(3, 0);
  });
});

describe('a visit in the real room', () => {
  const MIST: ArMode = { mode: 'encounter', creature: { key: 'a', speciesId: 'snoozle' }, mist: 1 };
  const CALM = { calm: true, tooFast: false };
  const RESTLESS = { calm: false, tooFast: false };

  function visit() {
    const engines: string[] = [];
    const room = createRoom((engine) => engines.push(engine));
    const pass = (ms: number, feet = CALM): void => {
      for (let left = ms; left > 0; left -= 250) room.step(250, feet);
    };
    return { room, engines, pass, view: room.store.getState };
  }
  /** Somebody stands on the carpet. */
  function arrived() {
    const all = visit();
    const { room, pass } = all;
    room.open(MIST);
    room.tracking(3, 1);
    room.eye(looking(40).position, looking(40).forward);
    room.found(anchor());
    pass(1_000);
    expect(all.view().state).toBe('here');
    return all;
  }
  const lines = (room: Room): string[] => {
    const heard: string[] = [];
    room.store.subscribe(({ hint }, { hint: before }) => {
      if (hint && hint !== before) heard.push(hint);
    });
    return heard;
  };

  it('changes the engines, looks for a floor and puts somebody there', () => {
    const { room, engines, pass, view } = visit();
    expect(view()).toMatchObject({ state: 'closed', hint: null });
    room.open(MIST);
    expect(engines).toEqual(['room']);
    expect(view()).toMatchObject({ state: 'searching', hint: 'search', mode: MIST, awake: false });
    room.tracking(3, 1);
    room.eye(looking(40).position, looking(40).forward);
    pass(2_000);
    expect(view()).toMatchObject({ state: 'searching', spot: null, awake: true });
    room.found(anchor());
    pass(250);
    // the first piece of a floor may be gone in a moment
    expect(view().state).toBe('searching');
    pass(750);
    expect(view()).toMatchObject({ state: 'here', hint: 'tap' });
  });

  it('never moves the place again', () => {
    const { room, pass, view } = arrived();
    const { spot } = view();
    room.found(anchor({ position: [0.4, 0.1, -1.5] }));
    room.eye(looking(20, 40).position, looking(20, 40).forward);
    pass(3_000);
    expect(view().spot).toBe(spot);
  });

  it('shows less Mist without closing anything', () => {
    const { room, engines, view } = arrived();
    room.change({ ...MIST, mist: 0.4 });
    expect(view()).toMatchObject({ state: 'here', mode: { mist: 0.4 } });
    expect(engines).toEqual(['room']);
  });

  it('speaks of one friend, and of several', () => {
    const { room, pass, view } = arrived();
    const three = ['a', 'b', 'c'].map((key) => ({ key, speciesId: 'snoozle' }));
    room.change({ mode: 'photo', creatures: three });
    pass(250);
    expect(view().hint).toBe('tapMany');
    room.change({ mode: 'photo', creatures: three.slice(0, 1) });
    pass(4_000);
    expect(view().hint).toBe('tap');
  });

  it('asks for a table when the globe comes, gives it a moment, and says once what a finger can do', () => {
    const { room, pass, view } = visit();
    const heard = lines(room);
    room.open({ mode: 'tabletop' });
    expect(view().hint).toBe('table');
    room.tracking(3, 1);
    room.eye(looking(32).position, looking(32).forward);
    room.found(anchor());
    pass(SURE_OF_THE_CARPET_MS - 500);
    expect(view().state, 'the table may still come').toBe('searching');
    room.found(anchor({ anchorId: 'table', position: [0, 0.45, -1.1], width: 0.8, height: 0.6 }));
    pass(500);
    expect(view()).toMatchObject({ state: 'here', hint: 'snow' });
    expect(view().spot?.position[1]).toBe(0.45);
    room.touched();
    pass(250);
    expect(view().hint).toBeNull();
    pass(4_000);
    expect(heard).toEqual(['table', 'snow']);
  });

  it('puts the globe on the carpet when nobody has a table', () => {
    const { room, pass, view } = visit();
    room.open({ mode: 'tabletop' });
    room.tracking(3, 1);
    room.eye(looking(40).position, looking(40).forward);
    room.found(anchor());
    pass(SURE_MS + 500);
    expect(view().state).toBe('searching');
    pass(SURE_OF_THE_CARPET_MS);
    expect(view()).toMatchObject({ state: 'here', hint: 'snow' });
  });

  it('is silent about the floor after a while, or as soon as somebody has touched it', () => {
    const slow = arrived();
    slow.pass(12_000);
    expect(slow.view().hint).toBeNull();
    const quick = arrived();
    quick.room.touched();
    quick.pass(250);
    expect(quick.view().hint).toBeNull();
  });

  it('says what is wrong with the picture, but not about one shaky moment', () => {
    const { room, pass, view } = visit();
    const heard = lines(room);
    room.open(MIST);
    room.tracking(2, 2);
    pass(500);
    room.tracking(3, 1);
    pass(4_000);
    expect(heard).toEqual(['search']);
    room.tracking(2, 2);
    pass(4_000);
    expect(view().hint).toBe('slower');
    room.tracking(2, 3);
    pass(4_000);
    expect(view().hint).toBe('bare');
    room.tracking(2, 4);
    pass(4_000);
    expect(view().hint).toBe('dark');
  });

  it('notices the dark on phones that say nothing about it', () => {
    const { room, pass, view } = visit();
    room.open(MIST);
    room.tracking(3, 1);
    room.light(60);
    pass(4_000);
    expect(view().hint).toBe('dark');
  });

  it('offers the picture when there is no floor for a long time, and still goes on looking', () => {
    const { room, pass, view } = visit();
    room.open(MIST);
    room.tracking(3, 1);
    room.eye(looking(40).position, looking(40).forward);
    pass(NOTHING_FOUND_MS - 500);
    expect(view().hint).toBe('search');
    pass(1_000);
    expect(view()).toMatchObject({ state: 'searching', hint: 'nothing' });
    room.found(anchor());
    pass(1_000);
    expect(view().state).toBe('here');
  });

  it('leads whoever has no table back to the globe, not to a picture that nobody knows', () => {
    const { room, pass, view } = visit();
    room.open({ mode: 'tabletop' });
    room.tracking(3, 1);
    pass(NOTHING_FOUND_MS + 500);
    expect(view().hint).toBe('noTable');
  });

  it('is short in a meeting, because everybody there waits until Wick has said it', () => {
    const { pass, view } = arrived();
    pass(5_500);
    expect(view().hint).toBeNull();
  });

  it('asks for the floor once more when it has lost it', () => {
    const { room, pass, view } = arrived();
    room.tracking(2, 3);
    pass(1_500);
    expect(view().state).toBe('here');
    pass(1_000);
    expect(view().state).toBe('lost');
    pass(4_000);
    expect(view().hint).toBe('lost');
    const { spot } = view();
    room.tracking(3, 1);
    pass(500);
    expect(view()).toMatchObject({ state: 'here', spot });
  });

  it('waits a moment when somebody walks, and closes when that goes on', () => {
    const { engines, pass, view } = arrived();
    pass(RESTLESS_MS - 250, RESTLESS);
    expect(view().hint).not.toBe('stand');
    pass(500, RESTLESS);
    expect(view().hint).toBe('stand');
    pass(500);
    expect(view().hint).not.toBe('stand');
    pass(WALKED_MS + 250, RESTLESS);
    expect(view()).toMatchObject({ state: 'closed', closedBy: 'walk' });
    expect(engines).toEqual(['room', 'stage']);
  });

  it('closes at once in a car', () => {
    const { room, view } = arrived();
    room.step(250, { calm: false, tooFast: true });
    expect(view()).toMatchObject({ state: 'closed', closedBy: 'fast', hint: null });
  });

  it('keeps everybody in the picture until the curtain has closed, and then forgets the room', () => {
    const { room, view } = arrived();
    room.close();
    expect(view()).toMatchObject({ state: 'closed', mode: MIST, closedBy: 'left' });
    expect(view().spot).not.toBeNull();
    room.forget();
    expect(view()).toMatchObject({ state: 'closed', spot: null, mode: null, awake: false });
  });

  it('is there at once when it is opened again before the camera was gone', () => {
    const { room, view } = arrived();
    const { spot } = view();
    room.close();
    room.open(MIST);
    expect(view()).toMatchObject({ state: 'here', spot });
  });

  it('begins from nothing when the engine was away in between', () => {
    const { room, pass, view } = arrived();
    room.close();
    room.forget();
    room.open(MIST);
    room.tracking(3, 1);
    pass(2_000);
    expect(view()).toMatchObject({ state: 'searching', spot: null });
  });

  it('closes only once', () => {
    const { room, engines } = arrived();
    room.close('broken');
    room.close('left');
    expect(engines).toEqual(['room', 'stage']);
    expect(room.store.getState().closedBy).toBe('broken');
  });
});
