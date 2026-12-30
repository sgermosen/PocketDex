---
id: T-280
title: Put the world of the globe beside the path of the very first walk
phase: 1
tier: sonnet
size: M
area: app
status: open
needs: []
files: [packages/globe/src/models/props.ts, packages/globe/src/models/scatter.ts, packages/globe/src/models/palette.ts, packages/globe/src/map/meadow.ts, packages/globe/test/models.test.ts, packages/globe/test/look.test.ts, packages/content/src/realms/cozy-hollow.ts, apps/mobile/src/stage/globe/MapLayer.tsx, apps/mobile/src/stage/look/moods.ts]
verify: npx vitest run --project globe && npm run content:check
parts: []
---

## Goal
The very first walk, and every walk of a family without a globe of its own yet, goes through an invented meadow. In all three pictures of it (browser, Android, iPhone) people see one path over bare peach-coloured ground with a few edged trees. Nothing says that the hills are cushions and the trees are floor lamps.
After this task the first 150 metres look like the globe that the story has just promised.

## What is there already
- `packages/globe/src/map/build.ts` `emptyGlobeMap()` and `map/meadow.ts` `inventMeadow`: one fixed meadow for everybody, 800 m, 73 ways, 430 places, no buildings. The app takes it in `apps/mobile/src/stage/globe/MapLayer.tsx` (about line 45)
- `packages/globe/src/models/props.ts` `propPlacements`: 422 things in the whole circle, but **1 within 40 m of home, 4 within 80 m, 17 within 150 m** (counted on 30 December, the same for all eight globes). Numbers at the top: `MOST_PER_KM2` 210, `SHARE`, `APART_M`; `scatter.ts` `spotsIn` with `GROVE_M` 60
- The second colour of the ground is there and nobody sees it: `palette.ts` (about line 57) mixes the patches from two colours that are neighbours already (`#e9b98a`, `#d99c78`). The fog of Cozy Hollow (`#f3c9a6`) has the colour of its ground, so everything behind 60 m disappears in it: `theme` in `packages/content/src/realms/cozy-hollow.ts`
- `T-266` makes groups, trees and roofs better for **every** map. It waits for others and may come later. This task is only about the way of the first walk, about contrast, and does not wait. Both change `props.ts`: whoever is second reads the first one

## Steps
1. **A decorated path.** Only in the invented meadow (the map knows that it is one), along the ways within 200 m of home: every 12 to 18 m a small group on alternating sides, two to four things from the `props` of the theme, one of them large (floor lamp, armchair rock), 4 to 9 m beside the way. A pure function with a fixed seed, in `props.ts` or next to it.
2. **Contrast.** Patches of the ground that can be seen in the shade of a phone outside: the second colour of Cozy Hollow becomes one that belongs to it but is not peach (a woollen green or plum, like a patchwork blanket), or the mix gets stronger. Cooler and thinner fog, so that the hills behind stand out. Check it in all four times of the day.
3. Look at the other seven globes with the same meadow and repair what became too loud.
4. Tests: at least 6 things within 40 m, 15 within 80 m; the same list twice; nothing on a way or on a place where somebody may wait.

## Easy to get wrong
- **Two phones of a family have to see the same.** Everything comes from the map and a fixed seed, nothing from chance or time
- Things keep 4.5 m away from every place (`PLACE_FREE_M`), otherwise a creature stands inside a lamp
- Triangles: the limits in `packages/globe/test/models.test.ts` stay. The things are shared models, but a cheap phone draws every one of them. `MapLayer.tsx` shows only those near the walker
- Real maps must not change through step 1. Things beside real streets are T-266
- The colours of a theme are used in encounters, Cheer-Offs and the garden as well (`apps/mobile/src/stage/scenes/colours.ts`): look at those pictures, too

## Done when
- [ ] The tests of step 4 are green
- [ ] In the pictures of `npm run e2e -- stage -g "globe-walk"` there are at least three different things of Cozy Hollow, ground in two colours and hills that can be told from the ground, by day and at night
- [ ] The same scene in the real apps: `npm run look -- phone -g "globe"` and `npm run look -- iphone -g "globe-walk"`
- [ ] The pictures of a meeting and of a Cheer-Off in Cozy Hollow are not worse than before
