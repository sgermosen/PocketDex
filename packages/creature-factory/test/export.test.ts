import { createRequire } from 'node:module';
import { readGlb, splitGlb } from '@game/glb';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { trianglesFor } from '../src/assemble.ts';
import { BUDGET } from '../src/budget.ts';
import type { ModelInfo } from '../src/export/info.ts';
import { completeLook, optionsFor } from '../src/node/make.ts';
import { PagePool } from '../src/node/pages.ts';
import { allRecipes, exampleRecipes, findRecipe, type Recipe } from '../src/node/recipes.ts';
import { loadWorld, type World } from '../src/node/species.ts';

interface Report {
  issues: { messages: { code: string; message: string; pointer?: string; severity: number }[] };
}
/** The official checker of the glTF standard. It has no types. */
const { validateBytes } = createRequire(import.meta.url)('gltf-validator') as {
  validateBytes(data: Uint8Array, options: { maxIssues: number }): Promise<Report>;
};
/** The engine makes its own tangents, whatever the file says. */
const ACCEPTED = new Set(['MESH_PRIMITIVE_GENERATED_TANGENT_SPACE']);

const EXPRESSIONS = ['open', 'blink', 'happy', 'sad', 'grumpy', 'asleep', 'wow', 'talk'];
const CLIPS = ['happy', 'idle', 'misted', 'sleep', 'talk', 'trick', 'walk', 'wave'];

let pool: PagePool;
let world: World;
beforeAll(async () => {
  [pool, world] = await Promise.all([PagePool.open(2), loadWorld()]);
}, 60_000);
afterAll(() => pool?.close());

async function make(recipe: Recipe): Promise<{ glb: Buffer; info: ModelInfo }> {
  const { glb, info } = await pool.run('model', completeLook(recipe), optionsFor(recipe, world));
  return { glb: Buffer.from(glb, 'base64'), info };
}

async function complaints(glb: Uint8Array): Promise<string[]> {
  const { issues } = await validateBytes(glb, { maxIssues: 0 });
  return issues.messages.filter((m) => !ACCEPTED.has(m.code)).map((m) => `${m.code} ${m.pointer ?? ''}: ${m.message}`);
}

describe('the exported files', () => {
  it.each(exampleRecipes())('$id keeps the standard and all limits', async (recipe) => {
    const { glb, info } = await make(recipe);
    expect(await complaints(glb)).toEqual([]);
    expect(glb.length).toBeLessThan(500_000);
    expect(info.triangles).toBeGreaterThan(3_000);
    expect(info.triangles).toBeLessThan(12_000);
    expect(info.joints).toBeLessThanOrEqual(12);
    expect(info.height).toBeGreaterThanOrEqual(0.35);
    expect(info.height).toBeLessThanOrEqual(1.2);
    expect(info.bounds.max[1] - Math.min(0, info.bounds.min[1])).toBeCloseTo(1, 2);
    expect(Object.keys(info.attach).sort()).toEqual(['back', 'hand', 'head']);

    const { json } = splitGlb(glb);
    expect(json.extensionsUsed).toBeUndefined();
    const model = readGlb(glb);
    expect(model.extras).toEqual(info);
    expect(model.animations.map((a) => a.name).sort()).toEqual(CLIPS);
    expect(model.skins.every((s) => s.joints.length <= 12)).toBe(true);
    for (const { name, channels } of model.animations) {
      const length = Math.max(...channels.map((c) => c.times[c.times.length - 1]));
      expect(length, name).toBeCloseTo(info.clips[name], 2);
    }
    const names = model.nodes.map((n) => n.name);
    if (recipe.id !== 'tumblestack') for (const face of EXPRESSIONS) expect(names).toContain(`face-${face}`);
  });

  it.each(allRecipes(['props']).filter((r) => /^(wishing-well|campfire|garden-bench)$/.test(r.id)))(
    '$id is a thing: small, without joints when nothing moves',
    async (recipe) => {
      const { glb, info } = await make(recipe);
      expect(await complaints(glb)).toEqual([]);
      expect(glb.length).toBeLessThan(300_000);
      // the well has a richer look than most things, because families stand in front of it
      expect(info.triangles).toBeLessThanOrEqual(trianglesFor(completeLook(recipe), BUDGET.props.triangles));
      expect(Object.keys(info.clips)).toEqual(recipe.id === 'garden-bench' ? [] : ['idle']);
      expect(info.joints > 0).toBe(recipe.id !== 'garden-bench');
    },
  );

  it('loops end in the pose in which they start, everything else in the pose in which idle starts', async () => {
    const model = readGlb((await make(findRecipe('sockrates'))).glb);
    const pose = (clip: string, end: boolean): Map<string, number[]> => {
      const animation = model.animations.find((a) => a.name === clip)!;
      return new Map(
        animation.channels
          .filter((c) => !model.nodes[c.node].name?.startsWith('face'))
          .map((c) => {
            const size = c.path === 'rotation' ? 4 : 3;
            const at = end ? c.values.length - size : 0;
            return [`${model.nodes[c.node].name} ${c.path}`, [...c.values.slice(at, at + size)]];
          }),
      );
    };
    const far = (a: Map<string, number[]>, b: Map<string, number[]>): number =>
      Math.max(
        0,
        ...[...a].map(([key, values]) => {
          const others = b.get(key);
          return others ? Math.max(...values.map((v, i) => Math.abs(v - others[i]))) : 0;
        }),
      );
    for (const clip of ['idle', 'misted', 'walk', 'sleep', 'talk']) {
      expect(far(pose(clip, false), pose(clip, true)), clip).toBeLessThan(0.02);
    }
    for (const clip of ['happy', 'trick', 'wave']) {
      expect(far(pose('idle', false), pose(clip, false)), `start of ${clip}`).toBeLessThan(0.06);
      expect(far(pose('idle', false), pose(clip, true)), `end of ${clip}`).toBeLessThan(0.06);
    }
  });

  it('one face at every moment, in the way in which the engine really shows it', async () => {
    const { glb, info } = await make(findRecipe('snoozle'));
    const { nodes, animations } = readGlb(glb);
    const all = nodes.map((_, i) => i);
    const faces = all.filter((i) => nodes[i].name?.startsWith('face-'));
    const above = (node: number): number[] => all.filter((i) => nodes[i].children?.includes(node));
    const carriers = new Set<number>();
    for (let level = faces.flatMap(above); level.length; level = level.flatMap(above))
      for (const joint of level) carriers.add(joint);
    expect(carriers.size).toBeGreaterThan(0);

    for (const { name, channels } of animations) {
      const of = (node: number, path: string) => channels.filter((c) => c.node === node && c.path === path);
      const scales = faces.map((face) => of(face, 'scale')[0]);
      for (const { times, interpolation } of scales) {
        expect(interpolation, `${name}: of many steps it shows only the first and the last`).toBe('LINEAR');
        expect([times[0], times[times.length - 1]], `${name}: a face without an end keeps the clip before`).toEqual([
          0,
          expect.closeTo(info.clips[name], 2),
        ]);
      }
      for (let t = 0.02; t < info.clips[name]; t += 1 / 24) {
        const seen = scales.filter(({ times, values }) => values[3 * times.findLastIndex((at) => at <= t)] === 1);
        expect(seen.length, `${name} after ${t.toFixed(2)} s`).toBe(1);
      }
      // otherwise the face stays in the air when a clip is cut off in the middle of a jump
      for (const joint of carriers)
        for (const path of ['translation', 'rotation', 'scale'])
          expect(of(joint, path).length, `${name}: ${path} of ${nodes[joint].name}`).toBe(1);
    }
  });

  it('are the same bytes every time, on a fresh page and after other recipes', async () => {
    const recipe = findRecipe('snoozle');
    const [first, , second] = await Promise.all([make(recipe), make(findRecipe('cocoamoo')), make(recipe)]);
    const other = await PagePool.open(1);
    try {
      const { glb } = await other.run('model', completeLook(recipe), optionsFor(recipe, world));
      expect(first.glb.equals(second.glb)).toBe(true);
      expect(first.glb.equals(Buffer.from(glb, 'base64'))).toBe(true);
    } finally {
      await other.close();
    }
  });

  it('a recipe that cannot be built is an error with a readable message, and the page goes on', async () => {
    const options = { kind: 'creature' as const, id: 'broken', height: 0.5 };
    const look = { pal: { a: '#ffffff' }, parts: [{ id: 'body', shape: 'ball' }, { use: 'nothing' }], face: {} };
    await expect(pool.run('model', look, options)).rejects.toThrow('Unknown kit part "nothing"');
    expect((await make(findRecipe('fortling'))).glb.length).toBeGreaterThan(100_000);
  });
});
