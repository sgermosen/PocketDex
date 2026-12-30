import { content } from '@game/content';
import type { RealmTheme } from '@game/core';
import type { GlobeMap } from '@game/globe';
import { emptyGlobeMap } from '@game/globe';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MapWish } from '../../src/stage/globe/work.ts';
import { createMapWork, keyOf, sliceMs } from '../../src/stage/globe/work.ts';

const HOME = 'AAECAwQFBgcICQoLDA0ODw';
const ELSEWHERE = 'Dw4NDAsKCQgHBgUEAwIBAA';
const globe = (salt: string): GlobeMap => emptyGlobeMap({ center: { lat: 0, lng: 0 }, radiusM: 200, salt });
const [dress, otherDress, thirdDress] = content.realms.map(({ theme }) => theme) as [
  RealmTheme,
  RealmTheme,
  RealmTheme,
];
const wish = (map: GlobeMap, theme: RealmTheme): MapWish => ({ map, theme, props: [] });
const HERE = { x: 0, y: 0 };

/** The cache folder of a phone, and a builder that uses it. */
function phone(files: string[] = []) {
  const disk = new Set(files);
  /** Held back, until a test lets them go. */
  const slow: Array<() => void> = [];
  let isSlow = false;
  const work = createMapWork({
    now: () => 0,
    async write(name) {
      if (isSlow) await new Promise<void>((done) => slow.push(done));
      disk.add(name);
      return { uri: name };
    },
    async discard(name, keep) {
      const start = name.replace('*', '');
      for (const file of disk)
        if (file.startsWith(start) && !keep.some((one) => file.startsWith(one))) disk.delete(file);
    },
  });
  return {
    work,
    disk,
    hold: () => {
      isSlow = true;
    },
    letGo: () => {
      isSlow = false;
      for (const done of slow.splice(0)) done();
    },
    async finish(): Promise<void> {
      for (let i = 0; i < 5_000 && !work.store.getState().complete; i++) {
        work.step(1);
        await Promise.resolve();
      }
      expect(work.store.getState().complete).toBe(true);
    },
    of: (which: MapWish): number => [...disk].filter((file) => file.startsWith(`map-${keyOf(which)}-`)).length,
  };
}

describe('the files of the drawn map', () => {
  afterEach(() => vi.restoreAllMocks());

  it('leave the phone in the moment in which the globe leaves the place', async () => {
    const { work, disk, finish, of } = phone();
    const home = wish(globe(HOME), dress);
    work.show(home, HERE);
    await finish();
    expect(of(home)).toBeGreaterThan(4);

    const meadow = wish(emptyGlobeMap(), dress);
    work.show(meadow, HERE);
    expect(of(home)).toBe(0);
    await finish();
    expect(of(meadow)).toBe(disk.size);
  });

  it('are deleted as well when they were still on their way to the disk', async () => {
    const { work, hold, letGo, finish, of } = phone();
    const home = wish(globe(HOME), dress);
    work.show(home, HERE);
    hold();
    for (let i = 0; i < 40; i++) work.step(1);
    work.show(wish(globe(ELSEWHERE), dress), HERE);
    letGo();
    await finish();
    expect(of(home)).toBe(0);
  });

  it('of an earlier day are thrown away, and nothing else in that folder', async () => {
    const home = wish(globe(HOME), dress);
    const mine = `map-${keyOf(home)}-island.abc.glb`;
    const { work, disk } = phone(['map-older-1_1.abc.glb', 'keeper-3.abc.glb', mine]);
    work.show(home, HERE);
    expect([...disk]).toEqual(['keeper-3.abc.glb', mine]);
  });

  it('wait for a while when the globe only wears another dress', async () => {
    const { work, finish, of } = phone();
    const map = globe(HOME);
    const [first, second, third] = [dress, otherDress, thirdDress].map((theme) => wish(map, theme)) as [
      MapWish,
      MapWish,
      MapWish,
    ];
    for (const next of [first, second]) {
      work.show(next, HERE);
      await finish();
    }
    expect(of(first)).toBeGreaterThan(4);
    work.show(first, HERE);
    expect(work.store.getState().complete).toBe(true);

    work.show(third, HERE);
    expect(of(first)).toBeGreaterThan(4);
    expect(of(second)).toBe(0);
  });
});

describe('another level of the phone', () => {
  const map = emptyGlobeMap({ center: { lat: 0, lng: 0 }, radiusM: 800, salt: HOME });
  const MUCH = { detailM: 190, maxTriangles: 150_000 };
  const LITTLE = { detailM: 110, maxTriangles: 40_000 };

  it('draws the pieces again that have too much, and the map never goes away', async () => {
    const { work, finish } = phone();
    work.show({ ...wish(map, dress), plan: MUCH }, HERE);
    await finish();
    const before = work.store.getState();
    work.show({ ...wish(map, dress), plan: LITTLE }, HERE);
    expect(work.store.getState()).toMatchObject({ key: before.key, near: true, pieces: before.pieces });
    expect(work.busy).toBe(false);
    work.walk(HERE);
    expect(work.busy).toBe(true);
    for (let i = 0; i < 5_000 && work.busy; i++) {
      work.step(1);
      await Promise.resolve();
    }
    const after = work.store.getState().pieces;
    expect(
      after
        .map((piece) => piece.id)
        .filter((id) => !id.endsWith('-lit'))
        .sort(),
    ).toEqual(
      before.pieces
        .map((piece) => piece.id)
        .filter((id) => !id.endsWith('-lit'))
        .sort(),
    );
    expect(after.some((piece) => !before.pieces.includes(piece))).toBe(true);
    // once is enough
    work.walk(HERE);
    expect(work.busy).toBe(false);
  });

  it('waits until a map that is just being built stands there', async () => {
    const { work } = phone();
    work.show({ ...wish(map, dress), plan: MUCH }, HERE);
    for (let i = 0; i < 30; i++) work.step(1);
    work.show({ ...wish(map, dress), plan: LITTLE }, HERE);
    work.walk(HERE);
    for (let i = 0; i < 5_000 && work.busy; i++) {
      work.step(1);
      await Promise.resolve();
    }
    expect(work.store.getState().pieces.some((piece) => piece.id === 'island')).toBe(true);
    work.walk(HERE);
    expect(work.busy).toBe(true);
  });
});

describe('the time for building in one picture', () => {
  it('is short on a fast phone, and nobody waits for minutes on a slow one', () => {
    expect(sliceMs(16.7, false)).toBe(3);
    expect(sliceMs(66, false)).toBeCloseTo(9.9);
    expect(sliceMs(1_000, false)).toBe(150);
  });

  it('is longer behind the curtain, and never more than half of what the picture takes anyway', () => {
    for (const picture of [16.7, 33, 66, 200, 400]) {
      expect(sliceMs(picture, true)).toBeGreaterThan(sliceMs(picture, false));
      if (picture > 30) expect(sliceMs(picture, true)).toBeLessThan(picture / 2);
    }
  });

  it('does not freeze the first picture after a pause', () => {
    for (const hurry of [true, false]) expect(sliceMs(600_000, hurry)).toBe(150);
    expect(sliceMs(0, false)).toBe(3);
  });
});
