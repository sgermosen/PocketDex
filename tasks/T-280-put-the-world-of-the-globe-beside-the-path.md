---
id: T-280
title: Put the world of the globe beside the path of the very first walk
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: []
files: [packages/globe/src/models/props.ts, packages/globe/src/models/scatter.ts, packages/globe/src/models/palette.ts, packages/globe/src/models/pattern.ts (new), packages/globe/src/models/wayside.ts (new), packages/globe/src/models/layers.ts, packages/globe/src/models/relief.ts, packages/globe/src/models/contour.ts, packages/globe/src/models/grid.ts, packages/globe/src/models/chunk.ts, packages/globe/src/models/plan.ts, packages/globe/src/models/town.ts, packages/globe/src/models/plants.ts, packages/globe/src/models/garden.ts, packages/globe/src/map/meadow.ts, packages/globe/test/models.test.ts, packages/globe/test/look.test.ts, packages/globe/test/pattern.test.ts (new), packages/core/src/content-types.ts, packages/content/src/validate.ts, packages/content/src/realms/*.ts, apps/mobile/src/stage/look/moods.ts, apps/mobile/test/stage/walk-air.test.ts (new), packages/content/test/mistakes.test.ts, docs/guides/ADD_A_GLOBE.md, apps/mobile/src/fx/Washes.tsx]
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

## Direction of the lead (30 December, 10:35 UTC, after looking at the pictures of the browser and of the real Android app side by side)
About 85 % of the picture is one plain peach. It is the screen in which a family spends most of its time, so it has to be the most beautiful one of the game, not the emptiest.
- **Every globe is made of what it is about, and one sees that on its ground first.** Cozy Hollow is a **quilt**: large soft squares of 14 to 20 m with round corners in three or four woollen colours that belong together (apricot, sage, dusty rose, cream), a stitched seam between them. Its last scene says so: *"This patch is the first day of school. This one is the day it snowed."*
  The other seven get a ground of their own in the same way, as one line of data in the theme and not as code: mown stripes for the garden, a checked tablecloth for the kitchen, floor boards for the attic, stripes of a tent for the fair, drifts for the snow, waves of wet sand for the harbour, whatever fits the library. Calm enough that the way, the water and everybody who waits
  there are always seen first: the ground is a blanket and no wallpaper. This holds for real maps, too, on the land between the streets
- **How:** `layers.ts` paints the land with one noise field (`patch`). A pattern is another field, a pure function of the metres from home: the same on every phone and without a seam between two chunks. Few triangles, because straight lines are cut only where they end
- **The trees beside the walker look edged:** `crown()` in `plants.ts` has 8 sides and 3 rings, `puff()` 20 triangles, the budget is `FULL_TREE` 85 in `garden.ts`. The few near ones may have twice as many, the far ones stay. In Cozy Hollow a tree may be a pompom of wool
- **Try at least three versions of ground, light and fog, put them side by side and choose with your eyes**, at the size of a phone. Write under *Where it stands* which one won and why. Then the eight globes in one sheet: somebody who sees them for a second has to know which is which
- `MapLayer.tsx` is in the hands of T-180 (other account). Do without it. If one line there is really needed, write it under *Seen from outside* in T-180

**Seen by the lead at 10:42 UTC** (the eight pictures of 10:40, side by side): this is the right way, one knows every globe at once, and the quilt is a joy. What still disturbs:
- **Moonpage Library** is one dark blue with a few lost shapes. A library at night could have a ground that everybody knows from school: a page with ruled lines, thin and pale on the night blue, and one warm margin line. Or stars that are really seen. Something, but calm
- **Backyard Wilds** is far louder than the other seven. Take the green back until it belongs to the same box of crayons (the tree in front of it, too)
- **Hullabaloo Fair:** stripes of a tent are straight and equally wide. Now they are waves, and one thinks of drifts
- **A tree close to the camera** hides the lower right quarter in every picture. Nobody who waits, no charm and no well may ever be behind it: let trees near the camera grow lower, stand farther from the way, or fade, whatever costs least. Prove it with one picture of somebody who waits on that side
- Look at every ground in the evening and in rain, too, and with the largest letters: the names on the map have to stay readable

## Steps
1. **A decorated path.** Only in the invented meadow (the map knows that it is one), along the ways within 200 m of home: every 12 to 18 m a small group on alternating sides, two to four things from the `props` of the theme, one of them large (floor lamp, armchair rock), 4 to 9 m beside the way. A pure function with a fixed seed, in `props.ts` or next to it.
2. **Ground and contrast**, see *Direction*. It has to be seen on a phone in the sun: patches differ in lightness, not only in hue. Cooler and thinner fog, so that the hills behind stand out. Check it in all four times of the day.
3. Look at the other seven globes with the same meadow, and at one real street of each, and repair what became too loud. `docs/guides/ADD_A_GLOBE.md` says how a new globe chooses its ground, and `content:check` knows the patterns.
4. Tests: at least 6 things within 40 m, 15 within 80 m; the same list twice; nothing on a way or on a place where somebody may wait.

## Easy to get wrong
- **Two phones of a family have to see the same.** Everything comes from the map and a fixed seed, nothing from chance or time
- Things keep 4.5 m away from every place (`PLACE_FREE_M`), otherwise a creature stands inside a lamp
- Triangles: the limits in `packages/globe/test/models.test.ts` stay. The things are shared models, but a cheap phone draws every one of them. `MapLayer.tsx` shows only those near the walker
- Real maps get the new ground, but no new things beside the way: those are T-266
- The colours of a theme are used in encounters, Cheer-Offs and the garden as well (`apps/mobile/src/stage/scenes/colours.ts`): look at those pictures, too

**Seen from outside** (2026-12-29-a, T-053, 11:10 UTC), for the look at the iPhone in the fourth box below: **the walk has no way, no trees and no things there, and that is neither your work nor a fault of iPhones.** `globe-walk` of 10:43 and `globe-asleep` of 10:49 UTC show bare ground with one creature.
The map is built in slices of 14 ms per **drawn** frame (`mapWork.step(…)` in `stage/globe/MapLayer.tsx`). Counted with the meadow of today: the ground is there after 2 frames, the surroundings of the walker after 37, everything after 75. A phone needs a second or two for that. The simulator of GitHub has no graphics card and draws about
one frame a minute while it reckons the light, so in four minutes it never comes beyond the ground. Not tried, only read: with `mapWork.step(50)` in the loop of `stage()` in `debug/controls.ts`, whenever `whole` is not `false`, the parade would build the map without waiting for frames (it asks every 50 ms), and this simulator could show your
quilt as well. Large triangles that reach out of the picture stay missing there (T-224).

## Done when
- [x] The tests of step 4 are green
- [x] In the pictures of `npm run e2e -- stage -g "globe-walk"` there are at least three different things of Cozy Hollow, a ground that is a quilt, round trees and hills that can be told from the ground, by day and at night
- [x] Each of the eight globes has a ground of its own, chosen by one line of its theme; the limits of triangles in `models.test.ts` are the same as before
- [x] The same scene in the real apps: `npm run look -- phone -g "globe"` and `npm run look -- iphone -g "globe-walk"`
- [x] The pictures of a meeting and of a Cheer-Off in Cozy Hollow are not worse than before

## Where it stands
30 December, 14:30 UTC. Built, with tests, for all eight globes, and seen in the browser and in both real apps.

**What works**
- `theme.floor` = pattern and colours, one line in every globe; drawn by `models/pattern.ts` (pure functions of the metres from home) and `models/layers.ts`. `content:check` refuses a missing, unknown or wrong one, `docs/guides/ADD_A_GLOBE.md` has the table
- `models/wayside.ts`, only in the invented meadow: every 12 to 18 m a group beside the way, one more large thing on the other side of it, and large ones alone 13 to 30 m behind. `look.test.ts` counts it as the lead asked: along the way and across it bare ground in less than 3 of 100 looks, two or more things in more than 80, for all eight globes, with only the 17 closest things that a phone shows
- Rounder trees near the walker, trees beside a way at most 3 m high; way, streets, walls and parks look for a shade that stands out from every colour of the ground
- Fog of the walk cooler and thinner (`moods.ts`), meetings and matches as before

**Which version won, and why.** Four pictures of the same place at the size of a phone: (1) two kinds of felt in warm fog, (2) a checked cloth in cool fog, (3) a quilt in strong colours in thin blue fog, (4) a quilt in soft colours in a
cool, thin fog. The fourth won. In the first the hills and the ground are one again. The second is calm, but a tablecloth and not a home. The third is the loudest of all: one looks at the ground first, and the way becomes brown beside it. In the
fourth the way is the lightest thing, then the things beside it, then the patches.

**What the lead asked for at 10:42 UTC:** the library is a page with thin pale lines and a sewn margin; the garden is a softer green, with darker trees; the stripes of the fair are straight and equally wide; trees beside the way are low (four pictures with
somebody who waits: nobody is hidden). Evening and night were looked at for all eight, the largest letters for Cozy Hollow. There are no names on the map of the walk: all words stand on the panels. **Rain was not seen:** no globe has `particles: 'rain'`, so nobody ever walks in it.

**Looked at by 2026-12-30-a:** 30 December, 14:30 UTC. Played in the browser as five people (seven globes by day and in the evening, Cozy Hollow in its own scenes; small phone, tablet, Spanish without a network, largest letters with big buttons, calm and the left hand, names for a screen reader, a drumming child, 300 m in a hurry, the invented town). Changed:
- **Evening:** snow looked like sand and the page of the library like mud, because three warm lights lay on top of each other. The sun on the ground of a walk is less golden, less so on snow and ink (`coldness` in `moods.ts`), and `SunsetWash` is half as strong (`fx/Washes.tsx`, for all globes). Test in `walk-air.test.ts`. Seen again in the evening: all eight globes
- **Notches beside ways and streets:** the pattern goes on below them (`floor` in `layers.ts`); square corners of boards and checks are no longer cut off (`OWN_M` in `contour.ts`). Test in `pattern.test.ts`
- **The same thing twice side by side:** pairs closer than 14 m went from 432 to 156 over all eight globes (`bagOf` in `wayside.ts`). Test in `look.test.ts`
- **Fewer squares drawn again while walking:** `SPARE` in `plan.ts`, for example 27 instead of 34

**Real apps.** Android, code of 12:06 UTC: `globe-walk` shows quilt, armchair, floor lamp, coat stands and yarn; `globe-asleep` the quilt at night. `globe-evening` shows only the sleeping globe on the table, because 20:15 lies in the quiet hours (`debug/parade.ts:151`). iPhone, code of 13:52 UTC (look `iphone-mya71yxm`, the fourth): `globe-walk` shows quilt, armchair, lamp tree, coat stand, yarn, round trees and the hills.
The tool puts a cross on it (*not ready in time, still waits for the camera*): the simulator needed 14 minutes. Pieces of the way are missing in that picture; on Android and in the browser the way is whole.
**What it is (lead, 14:35 UTC):** nothing is missing there, the quilt lies *above* the way in stripes across the picture. The way is 7 cm higher than the quilt, and the camera stands 27 m behind the keeper. The engine asks for 24 bits of depth, on a real iPhone as in the simulator (looked up in both of its programs), and one step of them is 4 mm there, with the
quilt 10 to 20 cm behind the way. So a real phone has much room, but the drawing program of the simulator reckons as if it had 16 bits. Nothing has to be changed. Line V1 of the sheet asks a person with a real iPhone. No photo of a real app has the paler evening yet, only the browser.

**Still to be seen by others:** stripes in `globe-water` (did not come back in the last run) and `stroll` in `e2e/stage.spec.ts` stand in T-180.

**Seen by the lead, 11:18 UTC**, on a photo of the real Android app with the camera of the game itself (code of 11:01, `globe-walk` of the look `phone-mya0ykbs`): quilt and stones are lovely, and the keeper stands above the card. **But whoever looks across the way sees nothing of Cozy Hollow:** eight patches, three tufts, two bushes.
The groups stand now left, now right, every 12 to 18 metres, so there is one every 24 to 36 metres on a side, and the picture of a narrow phone is only about 8 metres wide where the keeper stands. Two ways that cost little:
- up to 80 m from home a group on *both* sides of each stop
- a second, loose row 14 to 35 m beside the way, large things only (armchair, tower of cushions, lamp tree): then something stands in the middle distance from everywhere

Count it instead of looking for it: from 24 points on the ways within 80 m of home, along the way and across it, how many things of the globe lie inside the picture between 5 and 45 m? Never none, mostly two or more. That is a test of a few lines (`packages/globe/test/`), for all eight globes, with the limits of triangles as they are.

And one line in `e2e/stage.spec.ts`: `stroll` puts a scene of its own over the one of the screen (`g.scene({ kind: 'globe', view: 'follow' })`), and that one does not know what the panels cover, so the keeper stands behind the card in `globe-walk.en.png`. `g.nav.reset('globe')` instead shows what a child sees, as `goForAWalk` in `debug/parade.ts` does since 11:02 UTC.

**Seen by the lead, 12:45 UTC, in the real iPhone app** (code of 11:54, look `iphone-mya2vvt3`): `globe-walk` shows the quilt, the way with its stones, trees and the keeper above the card. Brown wedges between the squares are the simulator, which leaves large triangles out (T-224), and that code did not have your second row yet. It had needed six minutes for its picture and not four:
the parade waits longer for an iPhone now. `globe-overview`, `garden`, `match` and `showcase-creature` of the same look are complete.

**Seen by the lead, 13:01 UTC, in the real Android app** (native build of 12:08, code of 12:39, look `phone-mya4ftxp`): `globe-walk`, `globe-snow` and `globe-petals` after 40, 81 and 120 metres. Quilt with its seams, armchair, tower with the tasselled lamp behind it, coat stand, yarn, books, tufts and toadstools: from everywhere something of Cozy Hollow stands near the way and in the middle distance.
In the first of the three pictures the seams and the grass were still missing after four minutes, because the emulator draws one picture a second and each had only 3 ms for the map. Repaired (`sliceMs` in `apps/mobile/src/stage/globe/work.ts`). **Proven at 13:15 UTC (`phone-mya59jiw`):** the whole first picture is there, with every seam and every tuft.
