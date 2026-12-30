import { describe, expect, it } from 'vitest';
import { Assembly, assembleWithin } from '../src/assemble.ts';
import { BUDGET } from '../src/budget.ts';
import type { Look } from '../src/index.ts';

const body = { id: 'body', shape: 'ball', r: [0.5, 0.46, 0.45], at: [0, 0.6, 0], c: 'a' };
const look = (parts: Record<string, unknown>[], more: Partial<Look> = {}): Look => ({
  id: 'pip',
  pal: { a: '#f2b14c', b: '#e4574c' },
  parts: [body, ...parts],
  face: { eye: 'round', mouth: 'smile' },
  ...more,
});

/** Middle of the parts with this name. */
function middle(made: Assembly, name: string): number[] {
  const boxes = made.pieces.filter((p) => p.name === name).map((p) => p.patch.bounds());
  return [0, 1, 2].map((k) => {
    const middle = (Math.min(...boxes.map((b) => b[k])) + Math.max(...boxes.map((b) => b[k + 3]))) / 2;
    return Math.round(middle * 100) / 100 || 0;
  });
}
const joint = (made: Assembly, name: string) =>
  made.bones.find((b) => b.name === name)?.pivot.map((n) => Math.round(n * 100) / 100 || 0);

describe('a mirrored part', () => {
  const ear = { id: 'ear', mirror: true, shape: 'ball', r: 0.1, at: [0.2, 0.3, 0], c: 'a', move: ['sway', 5, 1] };

  it('stands on the other side of the creature', () => {
    const made = new Assembly(look([{ ...ear, at: [0.2, 1, 0] }]));
    expect([middle(made, 'earR'), middle(made, 'earL')]).toEqual([
      [0.2, 1, 0],
      [-0.2, 1, 0],
    ]);
  });

  it('stands on the other side of its group when the group is not in the middle', () => {
    const made = new Assembly(look([{ id: 'head', at: [-0.4, 1, 0], parts: [ear] }]));
    expect([middle(made, 'earR'), middle(made, 'earL')]).toEqual([
      [-0.2, 1.3, 0],
      [-0.6, 1.3, 0],
    ]);
    expect([joint(made, 'earR'), joint(made, 'earL')]).toEqual([
      [-0.2, 1.3, 0],
      [-0.6, 1.3, 0],
    ]);
  });

  it('leans with a group that leans', () => {
    const made = new Assembly(look([{ id: 'head', at: [0, 1, 0], rot: [0, 0, 90], parts: [ear] }]));
    // the top of the group points to the left of the picture: one ear is above, the other one below
    expect([middle(made, 'earR'), middle(made, 'earL')]).toEqual([
      [-0.3, 1.2, 0],
      [-0.3, 0.8, 0],
    ]);
  });
});

describe('a row', () => {
  const beads = (path: number[][], more = {}) =>
    new Assembly(
      look([{ id: 'beads', shape: 'row', n: 12, path, item: { shape: 'ball', r: 0.03, c: 'b' }, ...more }]),
    ).pieces
      .filter((p) => p.name === 'beads')
      .map((p) => {
        const box = p.patch.bounds();
        return [0, 1, 2].map((k) => (box[k] + box[k + 3]) / 2);
      });
  /** Smallest and largest distance from one bead to the next. */
  const steps = (ring: number[][]) => {
    const all = ring.map((a, i) => Math.hypot(...a.map((x, k) => x - ring[(i + 1) % ring.length][k])));
    return [Math.min(...all), Math.max(...all)];
  };
  const quarters = [0, 0.25, 0.5, 0.75].map((u) => [u, 0.5]);

  it('that is closed goes around the whole body, also when its path ends before it is around', () => {
    const [least, most] = steps(beads(quarters, { closed: true }));
    expect(least).toBeGreaterThan(0.2);
    expect(most / least).toBeLessThan(1.25);
    expect(beads(quarters, { closed: true })).toEqual(beads([...quarters, [1, 0.5]], { closed: true }));
    const [shortest, longest] = steps(beads(quarters.toReversed(), { closed: true }));
    expect([shortest, longest]).toEqual([least, most].map((n) => expect.closeTo(n, 3)));
  });

  it('that is open ends where its path ends', () => {
    const last = beads(quarters).at(-1) ?? [];
    expect(last[0]).toBeGreaterThan(0.3);
  });
});

describe('the number of triangles', () => {
  const beads = Array.from({ length: 30 }, (_, i) => ({
    shape: 'ball',
    r: 0.08,
    at: [0.4 * Math.cos(i), 0.6 + 0.3 * Math.sin(i), 0.3],
    c: 'b',
  }));

  it('of a body is smaller when there are more faces, because each of them brings eight expressions', () => {
    const face = { on: 'body', y: 0.4, eye: 'dot', mouth: 'smile' };
    const one = assembleWithin(look(beads), BUDGET.creatures.triangles);
    const three = assembleWithin(look(beads, { faces: [face, face] }), BUDGET.creatures.triangles);
    expect(one.triangles).toBeLessThanOrEqual(BUDGET.creatures.triangles);
    expect(one.triangles).toBeGreaterThan(BUDGET.creatures.triangles - 2000);
    expect(three.triangles).toBeLessThanOrEqual(BUDGET.creatures.triangles - 2000);
  });

  it('is larger for a landmark, and nobody gets coarser because it asks for the usual ones', () => {
    const usual = BUDGET.props.triangles;
    const of = (detail?: number) => assembleWithin(look(beads, detail ? { detail } : {}), usual);
    const [plain, landmark] = [of(), of(1.5)];
    expect(plain.triangles).toBeLessThanOrEqual(usual);
    expect(landmark.triangles).toBeGreaterThan(usual * 1.2);
    expect(landmark.triangles).toBeLessThanOrEqual(usual * 1.5);
    expect(landmark.quality).toBeGreaterThan(plain.quality);
    expect(of(1).triangles).toBe(plain.triangles);
  });
});
