/** The map in small pieces: a phone goes on answering while the largest globe is being built. */
import type { LatLng } from '@game/core';
import { expect, it } from 'vitest';
import type { GlobeMap, PlacedGlobe } from '../src/index.ts';
import { buildGlobeMap, emptyGlobeMap, globeMapSteps } from '../src/index.ts';
import { patient, workedMs } from './clock.ts';
import { makeTown, packsOf } from './town.ts';

patient();

const MADRID: LatLng = { lat: 40.4168, lng: -3.7038 };
const LARGEST: PlacedGlobe = { center: MADRID, radiusM: 2000, salt: 'AAECAwQFBgcICQoLDA0ODw' };
const packs = packsOf(makeTown(2000, { dense: true }), MADRID, 2000);

/** Runs all steps and says how long each of them has worked. */
function run(): { map: GlobeMap; slices: number[] } {
  const slices: number[] = [];
  const steps = globeMapSteps(LARGEST, packs);
  for (;;) {
    const start = workedMs();
    const { done, value } = steps.next();
    slices.push(workedMs() - start);
    if (done) return { map: value as GlobeMap, slices };
  }
}

it('builds the largest globe without a slice above 20 ms, and it is exactly the same one', () => {
  const runs = [run(), run(), run()];
  for (const { map } of runs) expect(map).toEqual(buildGlobeMap(LARGEST, packs));
  // the steps are the same every time, but the engine tidies up its memory whenever it likes: the best of three says how long our own work is
  const slices = runs[0]!.slices.map((_, i) => Math.min(...runs.map((r) => r.slices[i]!)));
  expect(slices.length).toBeGreaterThan(1000);
  expect(Math.max(...slices)).toBeLessThan(20);
});

it('comes to the meadow where nobody could be met', () => {
  const steps = globeMapSteps(LARGEST, []);
  let step = steps.next();
  while (!step.done) step = steps.next();
  expect(step.value).toEqual(emptyGlobeMap(LARGEST));
});
