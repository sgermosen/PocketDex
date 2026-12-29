---
id: T-109
title: Keep everybody five metres away from water, and real feet off an invented map
phase: 2
tier: sonnet
size: S
area: app
status: open
needs: [T-031]
files: [packages/globe/src/map/ground.ts, packages/globe/src/map/places.ts, packages/globe/test/map.test.ts, packages/globe/test/around.test.ts, apps/mobile/src/state/world/store.ts, apps/mobile/test/world-loop.test.ts, packages/i18n/src/en/home.ts, packages/i18n/src/es/home.ts, docs/COMPLIANCE.md, docs/legal/SAFETY_CONCEPT.md, docs/legal/RELEASE_CHECKLIST.md]
verify: npx vitest run --project globe && npx vitest run --project mobile world-loop features/globe
parts: []
---

## Goal
Small children run ahead to the creature that they see. Today it may stand with its toes in the canal: gap G28 of `docs/COMPLIANCE.md`, class A, so it has to be closed before the first family from outside walks with us (18 January 2027).
A second hole belongs to it: a globe with almost no public ground gets the invented meadow, and the live map runs there all the same.

## Read first
- `packages/globe/src/map/ground.ts`: `Areas.borderDistance`, `standable`. `packages/globe/src/map/places.ts`: `bestIn` and the constants above it
- `packages/globe/src/map/build.ts`: `MIN_PLACES`, `buildGlobeMap`, `emptyGlobeMap`
- `apps/mobile/src/state/world/store.ts`: `start` (`noMap`); the test about `noMap` in `apps/mobile/test/world-loop.test.ts`

## What is there already
- `ground.standable(x, y, houseMargin = 1)` is asked for **everybody** who waits somewhere: places of the map (`bestIn`), visitors, trails and gifts (`placeAround` in `personal.ts`), creatures beside a well and in the wind (`beside` in `around.ts`). So one line reaches all of them. It knows water only as inside or outside
- `ground.water.borderDistance(x, y, max)` → metres to the shore, at most `max`. Quick, but it looks at more squares than the other questions
- Water on the map: lakes and rivers with their outline, the sea, streams as bands (river 14 m wide, canal 10, stream, ditch and drain 3), ponds from 50 m²; smaller ones are drawn as large as 50 m² (`visible` in `apps/server/src/atlas/osm/convert.ts`). That half of G28 is done, the documents do not know it yet
- `bestIn` collects candidates (public spots, three points on each piece of a path, three on both sides of a street, six in a park) and takes the cheapest that is `standable`. A square of 70 m without one has no place
- The place on the map may change without harm: creatures are counted by slot, and the slot belongs to the square, not to the point
- `buildGlobeMap` with fewer than 8 places answers with the meadow (`attribution` is empty, `ground.openLand`). The store calls the region `ready` all the same, so `gps` starts there

## Steps
1. `WATER_CLEAR_M = 5` in `ground.ts`, beside `ROAD_HALF_M`. `standable` asks for it **last**: `this.water.borderDistance(x, y, WATER_CLEAR_M) >= WATER_CLEAR_M`. `walkable` stays as it is: people walk on quays and bridges, only nobody waits there.
2. **Towns with canals keep their creatures.** Only when no candidate of a square stands: a second round in `bestIn` with a point every 8 m along the same pieces, a street with both sides. No dice in it, so that nothing else on the map moves. Squares that have a place today and keep the distance look exactly as before.
3. **No real feet on an invented map.** `start('gps')` also answers `noMap` when the map that is there has no `attribution`. The sentence `noMap` in `home.ts` has to be right for both cases, streets that are still on their way and streets that do not exist. Suggestion: *"We have no streets here on our map yet. So we count steps."* / *"Todavía no tenemos calles aquí en el mapa. Así que contamos pasos."*
4. **Tests** in `map.test.ts`: every place of the town is at least 5 m from water, and there are still more than 300. A canal through a town (10 m wide, a street on both sides, their middle 9 m from the shore) keeps at least 80 % of the places that the same town has without the canal. A street with a ditch along each side, 4 m from its middle: no place beside
   it, and the map still works. A small island with less than 10 m of land: empty. The same map twice, with the packs in another order. In `around.test.ts`: visitors at a river, 200 seeds, all 5 m away. In `world-loop.test.ts`: `gps` on a globe whose region has no roads → `noMap`, `steps` works.
5. **Documents.** COMPLIANCE: G28 → *Done*, its row without `SMALLEST.water`, a name that no longer exists. SAFETY_CONCEPT: row "Water" in section 2, row "Distance to water" in section 5 (5 m, `WATER_CLEAR_M`). RELEASE_CHECKLIST: take "(G28)" away from 9.1 and "(G26)" from 4.8 (step 3 closes the last hole there). Both tests stay for ever, because the map can be wrong.

## Easy to get wrong
- `places.ts` runs on every phone of a family and must give the same result to the last digit: no `Math.random`, no order of a `Map` that depends on the download, rounding of the costs as today
- A place that fails must not fall back to "a bit closer to the water". Better no place in this square: nobody misses it, visitors come to the player anyway
- `personalPlace` ends with "the nearest known place" and then with the player's own position. The second one is only right because the player already stands there
- Ditches in the countryside may be dry. The pack does not say it, so they count as water
- Time: `buildGlobeMap` of the biggest globe has its own limit in the test "is ready in a moment", and `neighbours` the one in "are fast enough to ask for every second"
- The live map that stops with `noMap` in the middle of a walk would be wrong: this is asked when the walk starts

## Done when
- [ ] The verify command is green, and `grep -rn "standable" packages/globe/src` shows no second way around the distance
- [ ] The pictures of `npm run e2e -- globe` were looked at: nobody in the river, and the town is as full as before
- [ ] G28 is *Done* in all three documents, with the name of the constant
- [ ] `npm run check` is green
