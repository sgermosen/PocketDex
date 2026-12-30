import type { AtlasPack, LatLng } from '@game/core';
import { atlasPacks, BALANCE, project } from '@game/core';
import { decodeShare, encodeShare } from '@game/globe';
import { createTranslator } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import { NetError } from '../../src/contracts/services.ts';
import type { Bunch } from '../../src/features/place-globe/cells.ts';
import { cut, lying } from '../../src/features/place-globe/cells.ts';
import { marksOf, withRoom } from '../../src/features/place-globe/marks.ts';
import type { Direction, Frame } from '../../src/features/place-globe/placing.ts';
import {
  covers,
  glassOf,
  isFarAway,
  isFresh,
  isSameGlobe,
  MOST_SQUARES,
  minutesToEdge,
  moved,
  onTheMap,
  ownEdge,
  placeAt,
  radiusAt,
  scaleFor,
  sizeNear,
  squaresFor,
  step,
  stepOfSize,
  wordsAt,
} from '../../src/features/place-globe/placing.ts';
import { createSquares } from '../../src/features/place-globe/squares.ts';

const MUNICH: LatLng = { lat: 48.2, lng: 11.6 };
const PHONE = { width: 358, height: 400 };
const { minGlobeM, defaultGlobeM, maxGlobeM } = BALANCE.reach;

describe('the glass on the map', () => {
  it('always has the same size on the screen, however large the globe is', () => {
    for (const radiusM of [minGlobeM, defaultGlobeM, maxGlobeM])
      expect(2 * radiusM * scaleFor(radiusM, 358)).toBeCloseTo(glassOf(358));
    expect(radiusAt(scaleFor(defaultGlobeM, 358), 358)).toBeCloseTo(defaultGlobeM);
  });

  it('leaves room for the arrows beside it, and is never small', () => {
    for (const side of [270, 340, 358, 700]) expect((side - glassOf(side)) / 2).toBeGreaterThanOrEqual(60);
    for (const side of [180, 240, 340, 700]) expect(glassOf(side)).toBeGreaterThanOrEqual(side * 0.55);
  });

  it('says at its line where it ends for a child: below the pin, inside the glass and as close as that allows', () => {
    const high = { firstLine: 20, all: 36 };
    for (const side of [240, 257, 305, 352])
      for (const share of [0.1, 0.2, 0.4, 0.5, 0.8, 0.95]) {
        const [r, top] = [glassOf(side) / 2, wordsAt(glassOf(side), share, high)];
        expect(top).toBeGreaterThan(5);
        expect(top + high.all).toBeLessThan(r);
        expect(Math.abs(r * share - top - high.all / 2)).toBeLessThan(high.all);
      }
    // as long as there is room the first of two lines lies on it
    expect(wordsAt(180, 0.5, high)).toBe(35);
  });

  it('only has sizes that can be told apart when somebody reads them', () => {
    const sizes = new Set(Array.from({ length: 4_000 }, (_, metres) => sizeNear(metres)));
    expect(Math.min(...sizes)).toBe(minGlobeM);
    expect(Math.max(...sizes)).toBe(maxGlobeM);
    const { distance } = createTranslator('en');
    expect(new Set([...sizes].map(distance)).size).toBe(sizes.size);
    for (const size of sizes) expect(sizeNear(size)).toBe(size);
  });

  it('moves the slider by steps that lead back the same way', () => {
    for (let size: number = minGlobeM; size < maxGlobeM; ) {
      const larger = sizeNear(size + stepOfSize(size));
      expect(larger).toBeGreaterThan(size);
      expect(sizeNear(larger - stepOfSize(larger))).toBeLessThan(larger);
      size = larger;
    }
  });

  it('says how long a family walks to the edge', () => {
    expect([minGlobeM, defaultGlobeM, maxGlobeM].map(minutesToEdge)).toEqual([4, 16, 40]);
  });

  it('knows whose rules end earlier', () => {
    expect(ownEdge(800, 400)).toBe(400);
    expect(ownEdge(800, 800)).toBeNull();
    expect(ownEdge(400, 800)).toBeNull();
  });
});

describe('the globe that stands already', () => {
  const globe = { center: MUNICH, radiusM: 800 };

  it('is recognised after a way there and back', () => {
    const back = step(step(MUNICH, 'north', 800), 'south', 800);
    expect(isSameGlobe(globe, { center: back, radiusM: 800 })).toBe(true);
    expect(isSameGlobe(globe, { center: back, radiusM: 850 })).toBe(false);
    expect(isSameGlobe(globe, { center: placeAt(MUNICH, { x: 2, y: 0 }), radiusM: 800 })).toBe(false);
  });

  it('gets new flat ground before the round Earth shows', () => {
    expect(isFarAway(MUNICH, placeAt(MUNICH, { x: 15_000, y: 5_000 }))).toBe(false);
    expect(isFarAway(MUNICH, placeAt(MUNICH, { x: 0, y: 25_000 }))).toBe(true);
    // until then an arrow and the ground agree to within a few metres
    const far = placeAt(MUNICH, { x: 14_000, y: 14_000 });
    const north = step(far, 'north', maxGlobeM);
    expect(project(MUNICH, north).y - project(MUNICH, far).y).toBeCloseTo(maxGlobeM / 4, 0);
  });
});

describe('moving the map', () => {
  const scale = scaleFor(defaultGlobeM, 358);

  it('looks further to the west when a finger pushes it to the right, and further to the north when it is pulled down', () => {
    const middle = moved({ x: 0, y: 0 }, 50, 30, scale);
    expect(middle.x).toBeCloseTo(-50 / scale);
    expect(middle.y).toBeCloseTo(30 / scale);
  });

  it.each<[Direction, number, number]>([
    ['north', 0, 200],
    ['east', 200, 0],
    ['south', 0, -200],
    ['west', -200, 0],
  ])('an arrow to the %s goes a quarter of the way to the edge', (direction, x, y) => {
    const { x: east, y: north } = project(MUNICH, step(MUNICH, direction, defaultGlobeM));
    expect(east).toBeCloseTo(x);
    expect(north).toBeCloseTo(y);
  });

  it('goes on behind the 180th meridian, and stops where the map ends', () => {
    const taveuni = { lat: -16.85, lng: 179.999 };
    const further = step(taveuni, 'east', maxGlobeM);
    expect(further.lng).toBeLessThan(-179.99);
    expect(project(taveuni, further).x).toBeCloseTo(maxGlobeM / 4);
    const back = step(further, 'west', maxGlobeM);
    expect(back.lng).toBeCloseTo(taveuni.lng);
    expect(placeAt({ lat: 84.99, lng: 0 }, { x: 0, y: 5_000 }).lat).toBe(85);
  });

  it('opens on the last place that a map has for a phone at the pole, and exactly where every other phone is', () => {
    const north = onTheMap({ lat: 89.95, lng: 20 });
    expect(north).toEqual({ lat: 85, lng: 20 });
    // a globe out there would be refused by the world of the game, long after the page has said that it stands
    expect(decodeShare(encodeShare({ center: north, radiusM: 800, salt: 'AAAAAAAAAAAAAAAAAAAAAA' }))).not.toBeNull();
    expect(onTheMap(MUNICH)).toEqual(MUNICH);
  });
});

describe('the picture under the window', () => {
  const window = (x: number, y: number, scale = 0.2): Frame => ({ middle: { x, y }, scale, width: 350, height: 400 });
  const picture: Frame = { ...window(1_000, -500), width: 600, height: 700 };

  it('is enough until the window looks over its edge', () => {
    // 125 points of room on the left and right, 150 above and below: at 0.2 points a metre that is 625 and 750 metres
    for (const [x, y] of [
      [0, 0],
      [620, 0],
      [-620, 740],
      [0, -740],
    ] as const)
      expect(covers(picture, window(1_000 + x, -500 + y))).toBe(true);
    for (const [x, y] of [
      [630, 0],
      [-630, 0],
      [0, 760],
      [0, -760],
    ] as const)
      expect(covers(picture, window(1_000 + x, -500 + y))).toBe(false);
  });

  it('is not enough when the streets have become much larger or smaller', () => {
    expect(covers(picture, window(1_000, -500, 0.25))).toBe(true);
    expect(covers(picture, window(1_000, -500, 0.4))).toBe(false);
    expect(covers(picture, window(1_000, -500, 0.1))).toBe(false);
  });

  it('is painted again for a map that rests, unless next to nothing has changed', () => {
    expect(isFresh(picture, window(1_000, -500))).toBe(true);
    expect(isFresh(picture, window(1_100, -400))).toBe(true);
    expect(isFresh(picture, window(1_300, -500))).toBe(false);
    expect(isFresh(picture, window(1_000, -500, 0.21))).toBe(false);
  });
});

describe('the squares that can be seen', () => {
  it('begin with the one in the middle, and always hold the whole globe', () => {
    for (const center of [MUNICH, { lat: 0.5, lng: -20.5 }, { lat: 60.2, lng: 24.9 }, { lat: -16.85, lng: 179.999 }])
      for (const radiusM of [minGlobeM, defaultGlobeM, maxGlobeM]) {
        const ids = squaresFor(center, radiusM, PHONE);
        expect(ids[0]).toBe(atlasPacks(center, 1)[0]);
        expect(ids).toEqual(expect.arrayContaining(atlasPacks(center, radiusM)));
        expect(ids.length).toBeLessThanOrEqual(MOST_SQUARES);
      }
  });

  it('are not more than the window shows', () => {
    // in the middle of a square nothing but this square can be seen
    const [z, x, y] = atlasPacks(MUNICH, 1)[0]!.split('/').map(Number) as [number, number, number];
    const n = 2 ** z;
    const latOf = (row: number): number => (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / n))) * 180) / Math.PI;
    const middle = { lat: latOf(y + 0.5), lng: ((x + 0.5) / n) * 360 - 180 };
    expect(squaresFor(middle, defaultGlobeM, PHONE)).toEqual([`${z}/${x}/${y}`]);
    // a wide window looks to both sides and not up and down
    const wide = squaresFor(middle, maxGlobeM, { width: 1200, height: 400 });
    expect([...wide].sort()).toEqual([x - 1, x, x + 1].map((column) => `${z}/${column}/${y}`));
  });

  it('are none before the window has a size', () => {
    expect(squaresFor(MUNICH, defaultGlobeM, { width: 0, height: 0 })).toEqual([]);
  });

  it('stay few in the far north, where every square is small', () => {
    const ids = squaresFor({ lat: 78.22, lng: 15.65 }, maxGlobeM, { width: 768, height: 900 });
    expect(ids).toHaveLength(MOST_SQUARES);
    expect(ids[0]).toBe(atlasPacks({ lat: 78.22, lng: 15.65 }, 1)[0]);
  });
});

const packOf = (id: string, more: Partial<AtlasPack> = {}): AtlasPack => ({
  id,
  origin: MUNICH,
  roads: [],
  parks: [],
  water: [],
  buildings: [],
  spots: [],
  attribution: 'An invented town',
  fetchedAt: 0,
  ...more,
});

describe('a square, sorted for painting', () => {
  const meets = ({ box }: Bunch, x: number, y: number): boolean =>
    box.west <= x && box.east >= x && box.south <= y && box.north >= y;

  it('is a street that belongs to every kilometre through which it goes, without a gap', () => {
    const p = [100, 500, 900, 500, 1_700, 500, 2_500, 500];
    const { street, major, path } = cut(packOf('12/1/1', { roads: [{ c: 'street', p }] })).roads;
    expect([major, path]).toEqual([[], []]);
    expect(street).toHaveLength(3);
    for (const x of [100, 900, 1_300, 1_700, 2_500]) expect(street.some((bunch) => meets(bunch, x, 500))).toBe(true);
    // end to end: the last point of a part is the first one of the next
    const parts = street.flatMap(({ lines }) => lines);
    expect(parts.map((part) => part[0])).toEqual([100, 900, 1_700]);
    expect(parts.map((part) => part.at(-2))).toEqual([900, 1_700, 2_500]);
  });

  it('keeps an area in one piece, because its islands are holes in it', () => {
    const lake = [0, 0, 3_000, 0, 3_000, 3_000, 0, 3_000];
    const island = [1_000, 1_000, 1_000, 2_000, 2_000, 2_000, 2_000, 1_000];
    const { water } = cut(packOf('12/1/1', { water: [lake, island] }));
    expect(water.filled).toEqual([{ box: { west: 0, south: 0, east: 3_000, north: 3_000 }, lines: [lake, island] }]);
    expect(water.edges.flatMap(({ lines }) => lines)).toHaveLength(2);
  });

  it('finds the houses of a neighbourhood without looking at those of the whole town', () => {
    const house = (x: number, y: number) => ({ h: 9, p: [x, y, x + 10, y, x + 10, y + 10, x, y + 10] });
    const { houses } = cut(packOf('12/1/1', { buildings: [house(50, 50), house(80, 50), house(5_050, 50)] }));
    expect(houses.map(({ lines }) => lines.length)).toEqual([2, 1]);
    expect(houses.filter((bunch) => meets(bunch, 55, 55))).toHaveLength(1);
  });

  it('survives what it does not know', () => {
    const roads = [
      { c: 'canal' as 'street', p: [0, 0, 10, 10] },
      { c: 'street' as const, p: [0, 0] },
    ];
    expect(cut(packOf('12/1/1', { roads, parks: [[0, 0, 1, 1]] }))).toMatchObject({
      roads: { major: [], street: [], path: [] },
      parks: { filled: [], edges: [] },
    });
  });

  it('lies beside its neighbour without a gap, also far from the middle of the map', () => {
    for (const ground of [MUNICH, { lat: 48.3, lng: 11.9 }]) {
      const south = { origin: { lat: 48.1658, lng: 11.6 } };
      const north = { origin: { lat: 48.2247, lng: 11.6 } };
      // the same corner, once from below and once from above
      const corner = { lat: 48.2247, lng: 11.68 };
      const [below, above] = [south, north].map((square) => {
        const at = lying(square, ground);
        const own = project(square.origin, corner);
        return { x: at.x + own.x * at.stretch, y: at.y + own.y };
      });
      expect(below!.x).toBeCloseTo(above!.x, 0);
      expect(below!.y).toBeCloseTo(above!.y, 0);
      expect(below!.x).toBeCloseTo(project(ground, corner).x, 0);
    }
  });
});

describe('places that everybody knows', () => {
  const spots: AtlasPack['spots'] = [
    { k: 'fountain', x: 100, y: 100 },
    { k: 'plaza', x: 300, y: 300 },
    { k: 'library', x: 110, y: 100 },
    { k: 'playground', x: 900, y: 900 },
    { k: 'zoo' as 'park', x: 1, y: 1 },
  ];

  it('are those that somebody recognises by a picture', () => {
    expect(cut(packOf('12/1/1', { spots })).marks.map(({ k }) => k)).toEqual(['fountain', 'library', 'playground']);
  });

  it('never cover each other: the library stays, and the fountain in front of it gives way', () => {
    expect(withRoom(marksOf(spots), 1).map(({ k }) => k)).toEqual(['library', 'playground']);
    // the same ones seen from closer
    const closer = marksOf(spots).map((mark) => ({ ...mark, x: mark.x * 8, y: mark.y * 8 }));
    expect(withRoom(closer, 1).map(({ k }) => k)).toEqual(['library', 'playground', 'fountain']);
  });

  it('are only the large houses when half a town can be seen', () => {
    const apart = marksOf(spots).map((mark, i) => ({ ...mark, x: i * 500 }));
    const kinds = (radiusM: number): string[] => withRoom(apart, scaleFor(radiusM, 350)).map(({ k }) => k);
    expect(kinds(maxGlobeM)).toEqual(['library']);
    expect(kinds(defaultGlobeM)).toEqual(['library', 'playground']);
    expect(kinds(minGlobeM)).toEqual(['library', 'playground', 'fountain']);
  });
});

/** A phone whose network answers when the test says so, and whose time stands still. */
function lookingAround() {
  let now = 0;
  const waiting = new Map<number, { at: number; run: () => void }>();
  let next = 1;
  const asked: string[] = [];
  const open = new Map<string, { bring: (pack: AtlasPack) => void; fail: (error: Error) => void }>();
  const squares = createSquares({
    timers: {
      set: (run, ms) => {
        waiting.set(next, { at: now + ms, run });
        return next++;
      },
      clear: (id) => void waiting.delete(id as number),
    },
    load: (id) => {
      asked.push(id);
      return new Promise((bring, fail) => open.set(id, { bring, fail }));
    },
  });
  const settle = () => new Promise<void>((done) => setImmediate(done));
  return {
    squares,
    asked,
    state: () => squares.store.getState(),
    ids: () =>
      squares.store
        .getState()
        .here.map(({ id }) => id)
        .sort(),
    async wait(ms: number) {
      now += ms;
      for (const [id, { at, run }] of [...waiting])
        if (at <= now) {
          waiting.delete(id);
          run();
        }
      await settle();
    },
    async bring(...ids: string[]) {
      for (const id of ids) open.get(id)!.bring(packOf(id));
      await settle();
    },
    async bringFrom(attribution: string, ...ids: string[]) {
      for (const id of ids) open.get(id)!.bring(packOf(id, { attribution }));
      await settle();
    },
    async fail(...ids: string[]) {
      for (const id of ids) open.get(id)!.fail(new NetError('offline', 'no network'));
      await settle();
    },
    async refuse(...ids: string[]) {
      for (const id of ids) open.get(id)!.fail(new NetError('notFound', 'no map of this region', 404));
      await settle();
    },
  };
}

describe('looking for the streets', () => {
  it('asks at once when the map opens, and shows every square as soon as it is there', async () => {
    const phone = lookingAround();
    phone.squares.want(['12/1/1', '12/1/2']);
    expect(phone.asked).toEqual(['12/1/1', '12/1/2']);
    expect(phone.state().streets).toBe('coming');
    await phone.bring('12/1/2');
    expect([phone.ids(), phone.state().streets]).toEqual([['12/1/2'], 'coming']);
    await phone.bring('12/1/1');
    expect([phone.ids(), phone.state().streets]).toEqual([['12/1/1', '12/1/2'], 'here']);
    expect(phone.squares.packs().map(({ id }) => id)).toHaveLength(2);
  });

  it('asks for nothing while somebody goes across the country, only where the map comes to rest', async () => {
    const phone = lookingAround();
    phone.squares.want(['12/1/1']);
    for (let x = 2; x < 40; x++) {
      phone.squares.want([`12/${x}/1`]);
      await phone.wait(300);
    }
    expect(phone.asked).toEqual(['12/1/1']);
    await phone.wait(200);
    expect(phone.asked).toEqual(['12/1/1', '12/39/1']);
  });

  it('asks for every square only once, whether it is there or still on its way', async () => {
    const phone = lookingAround();
    phone.squares.want(['12/1/1']);
    phone.squares.want(['12/1/1', '12/1/2']);
    await phone.wait(500);
    await phone.bring('12/1/1', '12/1/2');
    phone.squares.want(['12/1/2', '12/1/1']);
    await phone.wait(500);
    expect(phone.asked).toEqual(['12/1/1', '12/1/2']);
    expect(phone.state().streets).toBe('here');
  });

  it('keeps no more than nine, and never lets go of one that can be seen', async () => {
    const phone = lookingAround();
    for (let x = 1; x <= MOST_SQUARES + 3; x++) {
      phone.squares.want(['12/0/0', `12/${x}/0`]);
      await phone.wait(500);
      await phone.bring(...(x === 1 ? ['12/0/0'] : []), `12/${x}/0`);
    }
    expect(phone.ids()).toHaveLength(MOST_SQUARES);
    expect(phone.ids()).toContain('12/0/0');
    expect(phone.ids()).toContain(`12/${MOST_SQUARES + 3}/0`);
    expect(phone.ids()).not.toContain('12/1/0');
  });

  it('says that streets are missing, asks again later and less and less often, and at once when the network is back', async () => {
    const phone = lookingAround();
    phone.squares.want(['12/1/1', '12/1/2']);
    await phone.bring('12/1/1');
    await phone.fail('12/1/2');
    expect([phone.ids(), phone.state().streets]).toEqual([['12/1/1'], 'missing']);
    await phone.wait(11_000);
    expect(phone.asked).toEqual(['12/1/1', '12/1/2', '12/1/2']);
    // the words stay the same while it is asked for once more
    expect(phone.state().streets).toBe('missing');
    await phone.fail('12/1/2');
    await phone.wait(11_000);
    expect(phone.asked).toHaveLength(3);
    phone.squares.again();
    expect(phone.asked).toHaveLength(4);
    await phone.bring('12/1/2');
    expect(phone.state().streets).toBe('here');
    await phone.wait(100_000);
    expect(phone.asked).toHaveLength(4);
  });

  it('names who has made what is in the window, each of them once, and nobody else', async () => {
    const phone = lookingAround();
    phone.squares.want(['12/1/1', '12/1/2', '12/1/3']);
    expect(phone.state().credit).toBe('');
    await phone.bringFrom('One town', '12/1/1', '12/1/3');
    await phone.bringFrom('Another town', '12/1/2');
    expect(phone.state().credit).toBe('One town · Another town');
    phone.squares.want(['12/1/2']);
    expect(phone.state().credit).toBe('Another town');
    // the streets of the last place are still in the phone, but nobody sees them here
    phone.squares.want(['12/9/9']);
    expect([phone.ids().length, phone.state().credit]).toEqual([3, '']);
  });

  it('never asks again for a square that nobody has made a map of', async () => {
    const phone = lookingAround();
    phone.squares.want(['12/1/1', '12/1/2']);
    await phone.refuse('12/1/1');
    expect(phone.state().streets).toBe('coming');
    await phone.bring('12/1/2');
    expect([phone.ids(), phone.state().streets]).toEqual([['12/1/2'], 'none']);
    phone.squares.want(['12/1/1', '12/1/2']);
    await phone.wait(100_000);
    phone.squares.again();
    expect(phone.asked).toHaveLength(2);
    // at the edge of the window it is only empty ground
    phone.squares.want(['12/1/2', '12/1/1']);
    expect(phone.state().streets).toBe('here');
  });

  it('is quiet as soon as nobody looks any more', async () => {
    const phone = lookingAround();
    phone.squares.want(['12/1/1']);
    await phone.fail('12/1/1');
    phone.squares.want(['12/2/1']);
    phone.squares.stop();
    await phone.wait(100_000);
    expect(phone.asked).toEqual(['12/1/1']);
  });

  it('and stays quiet when a square that was still on its way does not come, or when the network is back', async () => {
    const phone = lookingAround();
    phone.squares.want(['12/1/1', '12/1/2']);
    phone.squares.stop();
    await phone.fail('12/1/1');
    await phone.wait(100_000);
    phone.squares.again();
    expect(phone.asked).toEqual(['12/1/1', '12/1/2']);
    // what comes all the same is there for the globe that is placed, and for whoever looks again
    await phone.bring('12/1/2');
    expect(phone.ids()).toEqual(['12/1/2']);
    phone.squares.want(['12/1/1', '12/1/2']);
    await phone.wait(500);
    expect(phone.asked).toEqual(['12/1/1', '12/1/2', '12/1/1']);
  });
});
