import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (path: string): string => readFileSync(new URL(`../../src/stage/${path}`, import.meta.url), 'utf8');

/** The last thing that somebody hangs up directly in a scene. */
const last = (source: string, scene: string): string | undefined =>
  source
    .slice(0, source.indexOf(`</${scene}>`))
    .trimEnd()
    .split('\n')
    .at(-1)
    ?.trim();

it('makes the picture solid at the very end, in the painted world and in the real room', () => {
  expect(last(read('Root.tsx'), 'ViroScene')).toBe('<Seal />');
  expect(last(read('ar/RoomScene.tsx'), 'ViroARScene')).toBe('<Seal />');
});

it('is there for every phone: also with bloom the engine leaves it out as long as nothing blooms', () => {
  expect(read('look/Seal.tsx')).not.toContain('useQuality');
});

it('changes no colour, hides nothing and catches no finger', () => {
  const row = /\n {2}seal: \[(.*), \{\}\],\n/.exec(read('look/materials.ts'))?.[1];
  expect(row).toBe("{ ...THROUGH, colorWriteMask: ['Alpha'], readsFromDepthBuffer: false }");
  const seal = read('look/Seal.tsx');
  expect(seal).toContain('ignoreEventHandling');
  expect(seal).toContain('shadowCastingBitMask={0}');
});

it('is drawn after everything else that says when it wants to be drawn', () => {
  const orders = (source: string): number[] =>
    [...source.matchAll(/renderingOrder=\{(-?\d+)\}/g)].map(([, order]) => Number(order));
  const [own] = orders(read('look/Seal.tsx'));
  for (const file of ['Root.tsx', 'effects/Swarm.tsx', 'effects/Effects.tsx', 'look/Weather.tsx', 'ar/RoomSigns.tsx'])
    for (const order of orders(read(file))) expect(order, file).toBeLessThan(own!);
});
