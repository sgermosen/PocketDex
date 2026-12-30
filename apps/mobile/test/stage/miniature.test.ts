import { content } from '@game/content';
import { describe, expect, it } from 'vitest';
import { littleHouse, littleLand } from '../../src/stage/clay/little-world.ts';
import type { Bounds, Miniature, Piece, Stand } from '../../src/stage/globe/miniature.ts';
import { heightOf, LAND, miniatureOf } from '../../src/stage/globe/miniature.ts';
import { agreement, trianglesOf } from './solid.ts';

const worlds = content.realms.map((realm) => ({ realm, world: miniatureOf(realm) }));
const only = ({ pieces }: Miniature, role: Piece['role']): Piece[] => pieces.filter((piece) => piece.role === role);
const between = (a: Stand, b: Stand): number => Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]);
/** These stand on the ground side by side. The boats swim, one thing sits on the roof, and the lantern hangs next to the door. */
const standing = ({ home, friend, pieces }: Miniature): Array<Stand & { name: string }> => [
  { ...home, name: 'home' },
  { ...friend, name: 'friend' },
  ...pieces
    .filter(({ role }) => !['boat', 'roof', 'lantern'].includes(role))
    .map((piece) => ({ ...piece, name: `${piece.role} ${piece.model}` })),
];
/** A sofa, a ladder, and a thing that hangs over to one side. */
const SHAPES: Bounds[] = [
  { min: [-1.3, 0, -0.7], max: [1.3, 1, 0.7] },
  { min: [-0.12, 0, -0.1], max: [0.12, 1, 0.1] },
  { min: [-0.2, 0, -0.4], max: [0.9, 1, 0.3] },
];

describe('the little world under the glass', () => {
  it('has a home, trees, a well, a gate and what makes this globe this one', () => {
    expect(worlds.length).toBeGreaterThanOrEqual(8);
    for (const { realm, world } of worlds) {
      expect(only(world, 'landmark'), realm.id).toHaveLength(1);
      expect(only(world, 'thing'), realm.id).toHaveLength(3);
      expect(only(world, 'gate'), realm.id).toHaveLength(1);
      expect(only(world, 'well').map(({ model }) => model)).toEqual([`well-${realm.id}`]);
      const trees = only(world, 'tree');
      expect(trees.length, realm.id).toBeGreaterThanOrEqual(5);
      expect(trees.length, realm.id).toBeLessThanOrEqual(8);
      expect(new Set(trees.map(({ height }) => height)).size).toBeGreaterThan(1);
      // home is what the eye finds first, apart from the one big thing behind it
      for (const { height } of [...only(world, 'thing'), ...trees]) expect(height).toBeLessThan(world.home.height);

      // the best places go to things that nobody finds in another globe
      const own = new Set(realm.props.map(({ id }) => id));
      const best = [...only(world, 'landmark'), ...only(world, 'thing')].map(({ model }) => model);
      expect(best.every((model) => own.has(model))).toBe(true);
      expect(new Set(best).size, `${realm.id}: ${best.join()}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('touches neither the glass nor itself, whatever shape its things have', () => {
    for (const { realm, world } of worlds) {
      for (const stand of [world.home, world.friend, ...world.pieces])
        for (const bounds of SHAPES) {
          const tall = heightOf(stand, bounds);
          expect(tall).toBeGreaterThan(0.04);
          expect(tall).toBeLessThanOrEqual(stand.height);
          const [x, y, z] = stand.at;
          for (let turn = 0; turn < 360; turn += 15) {
            const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
            const corner = [bounds.min[0]!, bounds.max[0]!].flatMap((a) =>
              [bounds.min[2]!, bounds.max[2]!].map((c) => [a, c] as const),
            );
            for (const [a, c] of corner) {
              // the feet of a thing may reach to its corners, its head is round
              const foot = Math.hypot(x + (a * cos + c * sin) * tall, z + (c * cos - a * sin) * tall);
              expect(foot, `${realm.id}`).toBeLessThan(1);
              const head = Math.hypot(x + (a * cos + c * sin) * tall * 0.5, z + (c * cos - a * sin) * tall * 0.5);
              expect(Math.hypot(head, y + tall), `${realm.id}`).toBeLessThan(1);
            }
          }
        }
      const all = standing(world);
      for (const [i, one] of all.entries())
        for (const other of all.slice(i + 1))
          expect(between(one, other), `${realm.id}: ${one.name} and ${other.name}`).toBeGreaterThan(
            (one.room + other.room) * 0.86,
          );
    }
  });

  it('has hills that end before the land ends', () => {
    for (const { world } of worlds)
      for (const { x, z, radius } of world.hills) expect(Math.hypot(x, z) + radius).toBeLessThan(LAND - 0.01);
  });

  it('leaves the path free, from the door through the gate', () => {
    for (const { realm, world } of worlds) {
      const [main, lane] = world.paths;
      const [first, last] = [main!.line[0]!, main!.line.at(-1)!];
      expect(Math.hypot(first[0] - world.home.at[0], first[2] - world.home.at[2])).toBeLessThan(world.home.room);
      expect(Math.hypot(last[0], last[2])).toBeGreaterThan(0.8);
      const [gate] = only(world, 'gate');
      expect(Math.min(...main!.line.map(([x, , z]) => Math.hypot(x - gate!.at[0], z - gate!.at[2])))).toBeLessThan(
        0.02,
      );
      for (const { wide, line } of [main!, lane!])
        for (const [x, , z] of line) {
          expect(Math.hypot(x - world.pond.x, z - world.pond.z), realm.id).toBeGreaterThan(
            world.pond.radius + wide / 2,
          );
          expect(Math.hypot(x - world.friend.at[0], z - world.friend.at[2]), realm.id).toBeGreaterThan(
            wide / 2 + world.friend.room,
          );
          for (const piece of world.pieces)
            if (!['gate', 'boat', 'roof', 'landmark'].includes(piece.role))
              expect(
                Math.hypot(x - piece.at[0], z - piece.at[2]),
                `${realm.id}: ${piece.role} ${piece.model} on the path`,
              ).toBeGreaterThan(wide / 2 + piece.room * 0.4);
        }
    }
  });

  it('is the same every time, and not every globe is built the same way round', () => {
    for (const { realm, world } of worlds)
      expect(miniatureOf(realm).pieces.map(({ model, at }) => [model, at])).toEqual(
        world.pieces.map(({ model, at }) => [model, at]),
      );
    expect(new Set(worlds.map(({ world }) => Math.sign(world.home.at[0]))).size).toBe(2);
  });

  it('is ready for a globe that nobody has drawn yet', () => {
    for (const props of [[], content.realms[0]!.props.slice(0, 1), content.realms[0]!.props.slice(0, 3)]) {
      const world = miniatureOf({ id: 'another-globe', props });
      expect(only(world, 'gate')).toHaveLength(1);
      expect(only(world, 'well')).toHaveLength(1);
      expect(world.home.height).toBeGreaterThan(0.3);
    }
  });

  it('is made of clay that is closed, stays on its plate and is not too much for a phone', () => {
    const { realm, world } = worlds[0]!;
    const land = littleLand(world, realm.theme, realm.id);
    const triangles = trianglesOf(land);
    expect(triangles.length).toBeLessThan(20_000);
    for (const { corners } of triangles)
      for (const [x, , z] of corners) expect(Math.hypot(x, z)).toBeLessThan(LAND + 0.02);
    expect(agreement(land)).toBeGreaterThan(0.9);
    const house = littleHouse(realm.theme);
    expect(trianglesOf(house).length).toBeLessThan(8_000);
    expect(agreement(house)).toBeGreaterThan(0.9);
    const tops = trianglesOf(house).flatMap(({ corners }) => corners.map(([, y]) => y));
    expect(Math.max(...tops)).toBeCloseTo(1, 1);
  });
});
