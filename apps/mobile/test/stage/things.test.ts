import { rawContent } from '@game/content';
import type { PropPlacement } from '@game/globe';
import { describe, expect, it } from 'vitest';
import { nearby } from '../../src/stage/globe/nearby.ts';
import { comesLast } from '../../src/stage/look/materials.ts';
import { arrange, ownLife, SMALLEST_SHARE } from '../../src/stage/scenes/scenery.ts';

/** Lamps along a street that leads to the north, one every ten metres. */
const street: PropPlacement[] = Array.from({ length: 30 }, (_, i) => ({
  id: 'garden-lamp',
  pos: { x: 0, y: i * 10 },
  y: 0,
  yaw: 0,
  size: 3,
}));

describe('the things around the player', () => {
  it('shows what is around, and lets only what is near move', () => {
    // the map counts to the north, the stage to the south
    const { seen, moving } = nearby(street, { x: 0, z: -100 }, 30);
    expect(seen[0]).toBe(1);
    expect(seen.at(-1)).toBe(19);
    expect(moving).toEqual([5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  });
  it('shows a castle from far away, and a ball of yarn only as long as it is more than a dot', () => {
    const sized = (size: number) =>
      nearby(
        street.map((lamp) => ({ ...lamp, size })),
        { x: 0, z: -100 },
        30,
      ).seen.map((i) => Math.abs(i - 10) * 10);
    expect(Math.max(...sized(6))).toBe(120);
    expect(Math.max(...sized(1))).toBe(40);
    expect(Math.max(...sized(0.7))).toBe(40);
  });
  it('takes the nearest ones when the phone cannot do more', () => {
    expect(nearby(street, { x: 0, z: -100 }, 5)).toEqual({ seen: [8, 9, 10, 11, 12], moving: [8, 9, 10, 11, 12] });
    expect(nearby(street, { x: 0, z: 200 }, 5)).toEqual({ seen: [], moving: [] });
  });
});

describe('the own life of a thing', () => {
  it('is its clip, and nothing for a bench that has none', () => {
    expect(ownLife({ idle: 5 }, '_r_1_').clip).toBe('idle');
    expect(ownLife({}, '_r_1_')).toEqual({});
  });
  it('is out of time with its neighbours, and always in the same way', () => {
    const times = street.map((_, i) => ownLife({ idle: 5 }, `_r_${i.toString(32)}_`).late!);
    expect(new Set(times).size).toBeGreaterThan(20);
    expect(Math.max(...times)).toBeLessThanOrEqual(1800);
    expect(ownLife({ idle: 5 }, '_r_1_').late).toBe(times[1]);
  });
});

describe('the globe behind a creature', () => {
  /** Meetings are numbered. */
  const pictures = (realm: (typeof rawContent.realms)[number], most = 60) =>
    Array.from({ length: most }, (_, i) => arrange(realm, 'encounter', 1, `e${(i + 1).toString(36)}`));
  /** What an upright phone shows at least half of: the camera stands 4.7 m in front of the creature and sees 0.17 m to each side per metre. */
  const onPhone = ({ at: [x, , z] }: { at: readonly [number, number, number] }) => Math.abs(x) < 0.17 * (4.7 - z);

  it.each(rawContent.realms.map((r) => [r.id, r] as const))(
    '%s: shows everything before something comes twice',
    (_, realm) => {
      const dry = realm.props.filter((prop) => prop.on !== 'water' && prop.on !== 'roof');
      for (const layout of ['encounter', 'garden', 'match', 'camp'] as const) {
        for (const [i] of pictures(realm).entries()) {
          const things = arrange(realm, layout, 1, `e${i.toString(36)}`);
          const times = dry.map(({ id }) => things.filter((thing) => thing.id === id).length);
          if (Math.max(...times) > 1 && layout !== 'match' && layout !== 'camp')
            expect(Math.min(...times)).toBeGreaterThan(0);
          for (const { on, id } of dry)
            if (on === 'edge') expect(things.filter((thing) => thing.id === id).length).toBeLessThan(2);
        }
      }
    },
  );
  it.each(rawContent.realms.map((r) => [r.id, r] as const))(
    '%s: shows a phone every thing within ten meetings',
    (_, realm) => {
      const dry = realm.props.filter((prop) => prop.on !== 'water' && prop.on !== 'roof').map(({ id }) => id);
      const seen = pictures(realm).map((things) => new Set(things.filter(onPhone).map(({ id }) => id)));
      for (let first = 0; first + 10 <= seen.length; first++) {
        const ten = seen.slice(first, first + 10);
        expect(dry.filter((id) => !ten.some((one) => one.has(id)))).toEqual([]);
      }
    },
  );
  it('makes nobody a toy, and nobody larger than it is', () => {
    for (const realm of rawContent.realms) {
      for (const { id, height } of pictures(realm).flat()) {
        const [least, most] = realm.props.find((prop) => prop.id === id)!.size;
        expect(height, id).toBeGreaterThanOrEqual(least * SMALLEST_SHARE - 1e-9);
        expect(height, id).toBeLessThanOrEqual(most);
      }
    }
  });
  it('looks the same when the app is opened again, and different at the next meeting', () => {
    const realm = rawContent.realms[0]!;
    expect(arrange(realm, 'encounter', 1, 'e7')).toEqual(arrange(realm, 'encounter', 1, 'e7'));
    expect(arrange(realm, 'encounter', 1, 'e7')).not.toEqual(arrange(realm, 'encounter', 1, 'e8'));
  });
  it('puts nothing right behind the head', () => {
    for (const realm of rawContent.realms)
      for (const { id, at } of pictures(realm).flat()) if (at[2] < 0) expect(Math.abs(at[0]), id).toBeGreaterThan(0.35);
  });
});

describe('a lamp', () => {
  it('is drawn after everything solid, otherwise its glow stays on the roof in front of it', () => {
    expect(comesLast('lamp')).toBe(true);
    expect(comesLast('glass')).toBe(true);
    for (const solid of ['world', 'creature', 'sky'] as const) expect(comesLast(solid)).toBe(false);
  });
});
