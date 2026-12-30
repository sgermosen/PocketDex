---
id: T-266
title: Show the best things behind a creature, and let nothing shine through a roof
phase: 2
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 15:13
by: 2026-12-30-a
needs: [T-042, T-176, T-180]
files: [apps/mobile/src/stage/scenes/scenery.ts, apps/mobile/src/stage/look/materials.ts, apps/mobile/src/stage/globe/MapLayer.tsx, packages/globe/src/models/props.ts, packages/globe/src/models/layers.ts, packages/globe/src/models/plants.ts, packages/globe/src/models/garden.ts, packages/content/src/realms/dreamlight-library.ts, packages/globe/test/*, apps/mobile/test/stage/*, e2e/on-stage.spec.ts, e2e/globe-near.spec.ts]
verify: npx vitest run --project globe && npx vitest run --project mobile stage && npm run e2e -- on-stage globe-near
parts: []
---

## Goal
All 72 pieces of scenery are drawn (T-090 to T-094), and behind a creature they look like a picture book: a wall of books with ladders, a gingerbread castle, a house in the snow with a cat in the window. Two strict judges walked through all of it on 30 December and saw what no recipe can repair:
the game shows the same thing twice side by side and hides others, makes some of them as small as toys, and lets lit windows shine through roofs and trees.

## Read first
- `arrange()` and `choose()` in `scenery.ts`; `edge()`, `roofs()`, `spots()` and the numbers at the top of `props.ts`; `layersOf()` in `layers.ts`
- `materials.ts`, the entry `lamp`, and [T-176](T-176-hand-out-a-material-only-when-the-engine-has-it.md): how light is drawn on a real phone

## What was seen
| What | Where | Why |
|---|---|---|
| **Lit windows shine through roofs and tree tops:** rows of soft yellow squares on every roof of the attic, the snow and the library, and through the crown of a tree | `materials.ts`: `world`, `creature` | Only materials with a `bloomThreshold` write into the engine's picture of the glow. `lamp` has 0.36, but houses, roofs and trees have none, so nothing in front of a window wipes its light away. Read in the engine and seen in the browser, not looked at on a phone. The obvious try is a high threshold for them, as the heroes have (1.5). Not tried: the engine then writes a value with alpha 0, which may wipe nothing while blending is on |
| **The same thing twice behind a creature**, always the same ones: two castles, two slides, two piles of suitcases, while the broccoli tree never comes | `choose()` | It only forbids the same thing twice in a row, and the dice depend on globe and layout alone. A bag that has to be empty before it is filled again shows all of them. Another one for every meeting, but the same one for this meeting when the app is opened again |
| **Large things as small as toys:** an armchair of 3 m is 0.4 m tall, a post with lamps of 3 m is 0.56 m and looks like a green hoop at the ear of the creature | `arrange()` | "Big" means at least 0.45 of the tallest thing. With 0.4 armchair and hatboxes come in, and nothing changes in the snow and the library. Small places ignore the real size: let them have what is really small, and nothing directly behind the head |
| **Things at the edge come through the misty wall:** the rug of the suitcases, the light of the wall of books, the steps of the house | `edge()` | They stand 2.5 to 6.5 m behind the line, however large they are. The distance has to grow with the size, by about half of it |
| **Holes in the square around a well:** where several ways meet, slivers of bare ground stay between them, dark blue in the library | `layersOf()` | `dropScraps` takes the small rests of the green away there, but the way does not fill the place. A small island inside of ways becomes way |
| **The funniest things are never seen:** moon, chimney with a hat and aerial stand on 0 to 3 of 422 roofs, and the moon is 1 to 1.8 m tall | `ROOF_SHARE`, `dreamlight-library.ts` | More roofs with something on them, and a moon of about 1.8 to 3 m |
| **Lawns, ponds and streets look empty:** never more than two different things within 21 m in the narrow view of a phone | `MOST_PER_KM2`, `APART_M` | Groups instead of an even sprinkle: a bench, a lamp and a tree together tell a story, and it costs no more models |
| **The ordinary trees and bushes have corners** next to the round broccoli and popcorn, and at the fair they are a dull olive | `plants.ts`, `garden.ts` | They are the most frequent thing of every globe |

## Steps
1. Take a "before": the encounter of all eight globes, a roof with windows behind it, a well with four ways and the edge, in one scratch test (`e2e/try-*.spec.ts`, `npm run look`)
2. The light first, because it is the only real fault. Prove it in the browser and with `npm run look -- phone -g "encounter|globe"`: both draw their light with another program
3. The bag, the sizes and the edge, each with a test that says no: no thing twice before every other was there once, nobody below 0.6 of its real size, no part of a thing inside of the line of the globe
4. Groups, roofs, trees. Count triangles and drawing calls before and after (`docs/guides/ADD_A_SCREEN.md`, the part about speed): a cheap phone has to draw it too
5. The "after", side by side

## Easy to get wrong
- [T-280](T-280-put-the-world-of-the-globe-beside-the-path.md) changes `props.ts` as well, but only for the invented meadow of the first walk, and the ground of Cozy Hollow. If it is done, read it first: groups beside a real street can use the same function
- Every phone of a family must have the same things at the same places of a globe, and the places must not depend on the size of the screen. A change of `props.ts` moves things once: that is fine, nobody owns them
- Things on water are left out of an encounter on purpose
- The creature is the star. Nothing behind it may be brighter, or touch the outline of its head

## Done when
- [ ] No light comes through a roof, a tree or a creature, in the browser and in the real Android app
- [ ] Every thing of a globe that stands on dry ground is seen within ten meetings, and never twice in one picture unless the globe has fewer than the places
- [ ] The eight encounters, a well, a roof and the edge were looked at side by side, before and after
- [ ] A globe of 800 m needs no more triangles near the player than before

## Seen from outside (2026-12-29-a, lane "little-world", 30 December 07:40 UTC)
**The light through the roofs has a cure that was tried in the engine**, and it needs no threshold: paint what glows after everything solid. The engine does that with everything that is not quite solid. Then a window that stands behind a roof fails the
depth test, and nothing of it gets into the picture of the glow. In the little world of the globe this is done (`Miniature.tsx`: the windows lie in a `ViroNode` with `opacity={0.98}`), and the four fuzzy balls on the roof are gone.
- **The streets need one line:** `<ViroNode visible={visible} opacity={piece.glow ? 0.98 : 1}>` in `Piece` of `stage/globe/MapLayer.tsx`. Tried in a copy, an evening street at quality `normal`: the second row of windows no longer burns through the roofs in front
  of it, and the windows that one sees are sharper. It is not in the shared tree, because T-098 held this file, and at 14:07 UTC T-037 does. When that one is done, it is yours
- **In the same `Piece`:** the old and the new version of a square stand together until the new one is ready, both at the same height, so grass and water can flicker in stripes for that moment (found by T-280, in `globe-water` of two of three runs on GitHub). Let the old one lie a few centimetres lower
  as soon as a new one is on its way
- **A lamp inside a model of the factory** has no node of its own, so the same has to be tried at the material `lamp` (`materials.ts`, T-176)
- What stays: far away the fog swallows the houses, but not the glow of their windows. A row of soft lights hangs in front of the hill then. It looks like a town at night, so look at it before you repair it

## Seen from outside (2026-12-29-a, the second look at the welcome, 30 December 11:30 UTC)
**On a low phone the ground of the campfire ends inside of the picture:** beside the card of the day an edge goes through the picture, and under it there is only the colour of the sky (320 x 568 at 235 points, 360 x 640 with its bars at 289; on 390 x 844 nobody sees it). The high card
pushes the camera 15 m away, and `GROUND` in `stage/scenes/CampfireScene.tsx` has a radius of 9 m. With 14 m the edge lies below the screen (computed with `poseOf` and `project`). It is not changed yet, because the radius is also the seed for tufts and pebbles: look at the picture afterwards

## Where it stands
**15:35 UTC, written and tested without a browser; no picture of it was looked at yet:**
- Light: `comesLast` in `materials.ts`. Whatever wears `lamp` is painted after everything solid (`Model.tsx`), so a window behind a roof leaves no glow. The extra node in `Miniature.tsx` is gone
- Behind a creature: `arrange` in `scenery.ts` gives every thing one place before anything comes twice, keeps to its real size (never below 0.6 of it), and has another picture for each meeting. `EncounterScene` hands in the key of the meeting
- Globe: groups (`models/groups.ts`, `props.ts`), things on real roofs (`roofTopOf` in `house.ts`), the edge measured from the front of a thing, holes between ways closed (`closeHoles` in `grid.ts`). Small things are drawn only close by (`nearby.ts`), so there are more of them and fewer models at a time

**Next:** look at the "before" and "after" of `e2e/try-scenery-eyes.spec.ts` (scratch, goes away at the end), then trees, then the two lines in `Piece` of `MapLayer.tsx`, then a real Android phone.
