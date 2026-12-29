import { describe, expect, it } from 'vitest';
import { Assembly, assembleWithin, TRIANGLES } from '../src/assemble.ts';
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

describe('the number of triangles', () => {
  const beads = Array.from({ length: 30 }, (_, i) => ({
    shape: 'ball',
    r: 0.08,
    at: [0.4 * Math.cos(i), 0.6 + 0.3 * Math.sin(i), 0.3],
    c: 'b',
  }));

  it('of a body is smaller when there are more faces, because each of them brings eight expressions', () => {
    const face = { on: 'body', y: 0.4, eye: 'dot', mouth: 'smile' };
    const one = assembleWithin(look(beads), TRIANGLES.creatures);
    const three = assembleWithin(look(beads, { faces: [face, face] }), TRIANGLES.creatures);
    expect(one.triangles).toBeLessThanOrEqual(TRIANGLES.creatures);
    expect(one.triangles).toBeGreaterThan(TRIANGLES.creatures - 2000);
    expect(three.triangles).toBeLessThanOrEqual(TRIANGLES.creatures - 2000);
  });
});
