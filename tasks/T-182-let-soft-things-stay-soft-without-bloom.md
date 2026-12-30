---
id: T-182
title: Let soft shadows, footprints and puffs stay soft on slow phones too
phase: 1
tier: sonnet
size: S
area: app
status: done
needs: [T-176]
files: [apps/mobile/src/stage/look/sprite-materials.ts, apps/mobile/src/stage/effects/Effects.tsx, apps/mobile/src/stage/look/Air.tsx, apps/mobile/src/stage/look/Weather.tsx, e2e/stage.spec.ts]
verify: npm run typecheck -- mobile && npm run e2e -- stage
parts: []
---

## Goal
On a slow phone and with the battery saver the stage draws without bloom (`quality.ts`). Everything that is soft and lies on top of something then gets a dark edge, because of one habit of the engine. For the Mist, the glass and the
clouds this is repaired (T-097), for sprites too, but nobody has judged their pictures. Particles still have it.

## What was found out
- Without bloom the engine lays its finished picture over black, as solid as its alpha says. A soft place that is painted with `blendMode: 'Alpha'` lowers this alpha (half and half gives 0.75), so black comes through. With bloom the alpha is
  1 again after the glow was added, and nobody sees anything
- `colorWriteMask: ['Red', 'Green', 'Blue']` in the material keeps the alpha at 1. Browser, iPhone and Android know this property (`THROUGH` in `look/materials.ts`). In the browser the Mist became silver again
- The comments *the engine darkens soft edges of pictures* (`look/shaders.ts`) and *the engine turns a fading picture dark instead of clear* (`effects/Effects.tsx`) are about the same thing
- To see it: `__game.quality('low')`, then any scene

## Steps
1. `spriteMaterial` in `sprite-materials.ts` has the same `colorWriteMask` since T-176 (with bloom it also took away a pale sheet around the glow of the campfire). Look at the soft spot below a figure and at every trail of `globe/Trail.tsx` with `low` and with `normal`. A shadow that was tuned dark may be too pale now.
2. Particles (`ViroParticleEmitter`) have no such property. Look at `puff`, petals and rain with `low`. If they are dirty: fewer and smaller, or `shine`. Do not touch what is lovely with bloom.
3. Correct the two comments.

## Easy to get wrong
- Read the picture of the real phones once (`npm run look -- phone`, T-261): the browser and a phone are the same engine, but not the same driver

## Done when
- [x] The scenes of `e2e/stage.spec.ts` that show an encounter, the campfire and the walk were looked at with `low` beside `normal`: nothing has a dark edge
- [x] The pictures with `normal` have not become worse

## Where it stands
Done. `stage-my9n3hbn` (30 December, 04:39 UTC) was looked at beside the pictures of the day before: Mist, true colours, campfire, garden at night, walk and Cheer-Off are the same or better, with `low` nothing has a dark edge.
- The pale squares around every light at night came from something else: an added picture also adds its alpha, which the engine then shows as a pale sheet. `colorWriteMask` in `spriteMaterial` and `THROUGH` (`stage/look/materials.ts`) keeps the alpha at 1.
- **Not looked at with `low`:** the garden. It uses the same three materials as the campfire.
- What the same light looks like in the real Android and iPhone app belongs to T-176.
- **Particles, 12:44 UTC:** they had a dark ring after all, with `low` and with `normal`, seen as soon as `g.weather('snow')` worked over a walk (before, no test could switch the weather on). *With bloom the alpha is 1 again* is true only while something blooms: the engine leaves bloom out in every other picture. Repaired for all of them at once by `stage/look/Seal.tsx`, held by `apps/mobile/test/stage/seal.test.ts`.
  `globe-snow` and `globe-petals` show it in the real apps (`npm run look -- phone -g "globe-snow|globe-petals"`).
