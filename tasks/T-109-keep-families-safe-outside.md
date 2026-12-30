---
id: T-109
title: Keep families away from water, off invented streets, and home before it gets dark
phase: 2
tier: sonnet
size: L
area: app
status: taken
since: 2026-12-30 01:04
by: 2026-12-30-a
needs: [T-031, T-032]
files: [packages/globe/src/map/ground.ts, packages/globe/src/map/places.ts, packages/globe/src/map/personal.ts, packages/globe/src/map/join.ts, packages/globe/src/map/build.ts, apps/mobile/src/stage/globe/places.ts, apps/mobile/test/stage/landmarks.test.ts (new), packages/globe/src/around.ts, packages/globe/README.md, apps/server/src/atlas/osm/rules.ts, apps/server/test/adapters/atlas-safety.test.ts, packages/globe/src/sun.ts (new), packages/globe/src/index.ts, packages/globe/test/map.test.ts, packages/globe/test/around.test.ts, packages/globe/test/sun.test.ts (new), packages/core/src/balance.ts, apps/mobile/src/state/world/store.ts, apps/mobile/src/state/dusk.ts (new), apps/mobile/src/state/way.ts (new), apps/mobile/src/features/globe/now.ts, apps/mobile/src/features/globe/Trouble.tsx, apps/mobile/src/features/globe/GlobeScreen.tsx, apps/mobile/src/features/globe/use-sensors.ts, apps/mobile/src/features/globe/use-dusk-note.ts (new), apps/mobile/src/features/outing/Handshake.tsx, apps/mobile/test/world-loop.test.ts, apps/mobile/test/dusk.test.ts (new), apps/mobile/test/features/globe.test.ts, packages/i18n/src/en/home.ts, packages/i18n/src/es/home.ts, packages/i18n/src/en/outing.ts, packages/i18n/src/es/outing.ts, e2e/globe.spec.ts, e2e/outing.spec.ts, e2e/stage.spec.ts, e2e/support/evening.ts (new), docs/COMPLIANCE.md, docs/legal/SAFETY_CONCEPT.md, docs/legal/RELEASE_CHECKLIST.md, docs/ROADMAP.md]
verify: npx vitest run --project globe && npx vitest run --project mobile world-loop dusk features/globe && npm run e2e -- globe outing
parts: []
---

## Goal
Three gaps have to be closed before the first family from outside walks with us (18 January 2027). They are independent of each other: do them one after the other and push after each.
**A.** Small children run ahead to the creature that they see, and today it may stand with its toes in the canal (gap G28 of `docs/COMPLIANCE.md`). **B.** A globe with almost no public ground gets the invented meadow, and the live map runs there all the same: real feet on invented paths (the last hole of G26).
**C.** Our page for families says "we are back before it gets dark". The quiet hours begin at eight, but in January it is dark in Dublin at half past four (G16). The phone knows where its globe is and what day it is, so it can say it in time. It only says it: a grown-up knows whether the street has lamps.

## Read first
- A: `packages/globe/src/map/ground.ts`: `Areas.borderDistance`, `standable`. `packages/globe/src/map/places.ts`: `bestIn` and the constants above it
- B: `packages/globe/src/map/build.ts`: `MIN_PLACES`, `buildGlobeMap`, `emptyGlobeMap`. `apps/mobile/src/state/world/store.ts`: `start` (`noMap`), and its test in `apps/mobile/test/world-loop.test.ts`
- C: `docs/legal/SAFETY_CONCEPT.md` section 2, row "Darkness", and section 6. `apps/mobile/src/features/globe/now.ts` (`Trouble`, `troubleOf`), `Trouble.tsx` (`TroubleNote`). `apps/mobile/src/features/outing/Handshake.tsx`: `askWeather`, `GrownUpLine`

## What is there already
- `ground.standable(x, y, houseMargin = 1)` is asked for **everybody** who waits somewhere: places of the map (`bestIn`), visitors, trails and gifts (`placeAround` in `personal.ts`), creatures beside a well and in the wind (`beside` in `around.ts`). So one line reaches all of them. It knows water only as inside or outside
- `ground.water.borderDistance(x, y, max)` → metres to the shore, at most `max`. Quick, but it looks at more squares than the other questions
- Water on the map: lakes and rivers with their outline, the sea, streams as bands (river 14 m wide, canal 10, stream, ditch and drain 3), ponds from 50 m²; smaller ones are drawn as large as 50 m² (`visible` in `apps/server/src/atlas/osm/convert.ts`). That half of G28 is done, the documents do not know it yet
- `bestIn` collects candidates (public spots, three points on each piece of a path, three on both sides of a street, six in a park) and takes the cheapest that is `standable`. A square of 70 m without one has no place. A place may move without harm: creatures are counted by slot, and the slot belongs to the square, not to the point
- `buildGlobeMap` with fewer than 8 places answers with the meadow (`attribution` is empty). The store calls the region `ready` all the same, so `gps` starts there
- `useDevice((d) => d.globe)` → `PlacedGlobe { center: { lat, lng }, radiusM, salt } | null`, only on this phone. `Clock { now, tz }` with `tz` = minutes to add to UTC, `services.clock.now()`, `services.clock.tz()`, `MINUTE`, `minuteOfDay(clock)` in core
- `player.safety.outingMinutes` (15 to 60), `player.outing.daylightMs`, `.activeMs`. "Daylight" there means the length of a walk and has nothing to do with the sun
- The handshake asks about the weather once a week (sentence 5); the first half of G16 is done
- `TroubleNote({ trouble })`: a line of paper under the ribbon with a picture and `home.trouble.<trouble>`. `troubleOf` returns the one thing that has to be said first. T-039 adds `battery`, shown for twelve seconds once per walk: if it is done, use its way for the dusk too
- Tests: `game.open({ at })` in `e2e/support/game.ts` sets the clock

## Steps
**A. Five metres from water**
1. `WATER_CLEAR_M = 5` in `ground.ts`, beside `ROAD_HALF_M`. `standable` asks for it **last**: `this.water.borderDistance(x, y, WATER_CLEAR_M) >= WATER_CLEAR_M`. `walkable` stays as it is: people walk on quays and bridges, only nobody waits there.
2. **Towns with canals keep their creatures.** Only when no candidate of a square stands: a second round in `bestIn` with a point every 8 m along the same pieces, a street with both sides. No dice in it, so that nothing else on the map moves. Squares that have a place today and keep the distance look exactly as before.
3. Tests in `map.test.ts`: every place of the town is at least 5 m from water, and there are still more than 300. A canal through a town (10 m wide, a street on both sides, their middle 9 m from the shore) keeps at least 80 % of the places that the same town has without the canal. A street with a ditch along each side, 4 m from its middle: no place beside it, and the map still works. A small
   island with less than 10 m of land: empty. The same map twice, with the packs in another order. In `around.test.ts`: visitors at a river, 200 seeds, all 5 m away.

   **Small streams vanish on large globes, and then nothing keeps a distance to them.** Measured on 30 December: a stream 3 m wide (`STREAMS` in `apps/server/src/atlas/osm/rules.ts:171`) loses about half of its length as soon as the globe is larger than 1,400 m, because `join.ts:180` then draws with `stepM: 3`; with 1,400 m or less nothing is lost. Either `stepM: 2` for the water on every globe (look at the time limits in the
   test), or no stream narrower than 5 m on the server. Test: twelve streams of 200 m in different directions on a globe of 2,000 m are still there. Ponds are fine: 50 m² survived in all of 1,600 tries, and whatever is below 40 m² is dropped on purpose.

**B. No real feet on an invented map**
4. `start('gps')` also answers `noMap` when the map that is there has no `attribution`. The sentence `noMap` in `home.ts` has to be right for both cases, streets that are still on their way and streets that do not exist: *"We have no streets here on our map yet. So we count steps."* / *"Todavía no tenemos calles aquí en el mapa. Así que contamos pasos."* Test: `gps` on a globe whose region has no roads → `noMap`, `steps` works.

**C. A word before it gets dark**
5. **`sun.ts`**, pure, no dependency:
   ```ts
   /** The moment of sunset on the local day of this clock, in milliseconds. null = the sun stays up or stays down all day. */
   export function sunsetAt(place: LatLng, clock: Clock): number | null;
   ```
   The usual formula (declination, equation of time, upper edge of the sun at -0.833 degrees), two minutes exact between 65 degrees north and south. Expected values from official tables, with the address in a comment (Madrid: IGN; one town each in Ireland, Argentina, Ecuador, northern Norway), never from memory. One day of each season, the night of the change to summer time, and `tz` of a phone that is still set to another country.
6. `BALANCE.limits`: `duskMinutes: 20` (say it so long before sunset), `wayHomeMinutes: 15` (a walk is not over when the lantern sleeps).
7. **`state/dusk.ts`**: hook `useDusk(): 'light' | 'soon' | 'dark'`, without a globe always `'light'`. It looks at the clock once a minute. `soon`: less than `duskMinutes` until sunset; `dark`: from sunset until midnight. Pure part `duskOfDay(sunset, now)`. (`duskOf` in `now.ts` is something else: the colour of the picture at the end of a walk.)
8. **At the door.** `Handshake`: when `now + (outingMinutes + wayHomeMinutes)` lies behind the sunset, one `GrownUpLine` in the place of the question about the weather. Before sunset: *"The sun goes down soon. A short round today?"* / *"El sol se pone pronto. ¿Hoy solo una vuelta corta?"* After it: *"It is dark outside. Only where the street is bright, and with something that shines."* /
   *"Ya es de noche. Solo por calles con luz, y con algo que brille."* The door stays open.
9. **On the way.** `Trouble` gets `dusk`, picture `moon`, after `outside` in the order: *"Soon it gets dark. Shall we walk home?"* / *"Pronto será de noche. ¿Volvemos a casa?"* Twelve seconds, once per walk, only when it changes from `light` to `soon` during the walk. After that the screen is as before.
10. Tests: the three states, no globe, polar night (`null` → `light`), the order in `features/globe.test.ts`. **e2e:** the pretended phone chooses its time zone by the real hour at which the test starts (`tz` in `services/harness/simulation.ts`), so over the globe of `g.place()` the sun goes down at another hour in every run. Place the globe yourself where noon is at noon: `g.parent(true)`, then
    `g.stores.device.getState().placeGlobe({ center: { lat: 40.4, lng: g.services.clock.tz() / 4 }, radiusM: 1000, salt: 'A'.repeat(22) })`. There the sun of 18 January 2027 goes down at 17:00, whatever the time zone is. Walk with `steps`. From 16:35 on: the line at the door, `g.passTime(6 * 60_000)` → the note on the way, both languages, pictures; on a day in June at the same hour nothing.
    **And:** count the commands and requests of the phone during the minute of the note: not one more than in a minute without it.

**Documents.** COMPLIANCE: G28 *Done* (its row names `SMALLEST.water`, which no longer exists), G16 *Done* and why nothing ends by itself. SAFETY_CONCEPT: rows "Water" and "Darkness" in section 2, the three numbers in section 5, the three sentences as 10 to 12 in section 6. RELEASE_CHECKLIST: take "(G28)" away from 9.1 and "(G26)" from 4.8, the tests themselves stay for ever, because the map can be wrong; new 9.11 "One walk into the evening in winter". ROADMAP, row "Eclipse pause": its last two sentences go.

## Easy to get wrong
- **The moment of sunset is a place.** Together with the day it gives a line on the Earth on which this family lives. So nothing that reaches our server may happen at this moment: no command, no flag in `player.flags` (a flag is a command with a time), no end of the walk, no refusal by the rules in `packages/core`. "Once per walk" is remembered in the component or in a store of the phone. This is why the plan of the old roadmap, to end the walk, was dropped
- The time in words ("17:51") would look like a countdown (house rule 7). Say "soon". Never frightening: no black picture, no "danger", no sound but the usual one of a note. Not for `stroll`: who walks from the sofa sits in the light. Without a placed globe nothing is said: do not guess the place from the language or the time zone
- `places.ts` runs on every phone of a family and must give the same result to the last digit: no `Math.random`, no order of a `Map` that depends on the download, rounding of the costs as today
- A place that fails must not fall back to "a bit closer to the water". Better no place in this square: nobody misses it, visitors come to the player anyway. Ditches in the countryside may be dry; the pack does not say it, so they count as water
- `personalPlace` ends with "the nearest known place" and then with the player's own position. The second one is only right because the player already stands there
- `buildGlobeMap` of the biggest globe has its own time limit in the test "is ready in a moment", and `neighbours` the one in "are fast enough to ask for every second"
- `noMap` in the middle of a walk would be wrong: this is asked when the walk starts

## Done when
- [x] `grep -rn "standable" packages/globe/src` shows no second way around the distance, and in the pictures of `npm run e2e -- globe` nobody stands in the river and the town is as full as before
- [x] The live map does not start on a map without `attribution`
- [ ] The sunset of five towns in four seasons agrees with the official tables within two minutes
- [x] The test that counts commands and requests fails when somebody adds a `run({ type: 'flag', … })` to the note (try it)
- [x] Pictures of the door and of the note were looked at on the smallest phone, with large text
- [ ] G16, G26 and G28 are *Done* in COMPLIANCE, `npm run check` is green

## Where it stands
**Works:** all three parts, with tests; the `verify` command is green.
- *Water:* `WATER_CLEAR_M` in `ground.ts`, the second round in `bestIn` (`places.ts`). Without the second round a town with a canal keeps 70 % of the places beside it, with it more than 80 %.
- *Invented map:* `hasStreets` in `state/world/store.ts`. A live walk also stops when the globe is placed somewhere else, until its streets are there. A picture of it: `.shots/globe/no-streets.*`.
- *Evening:* `sun.ts` → `state/dusk.ts` (`useDusk(minutes)`: the door asks for the whole walk and the way home, the globe for 20 minutes) → `Handshake.tsx`, and `watchDusk` in `now.ts` with `use-dusk-note.ts`. The twelve seconds run only while people see the note.
  Adding `run({ type: 'flag', … })` to it was tried: the test fails.

**Missing:**
1. *The official tables.* The network of that machine refuses astronomia.ign.es, aa.usno.navy.mil, hidro.gob.ar and gml.noaa.gov. `sun.test.ts` therefore compares with the ephemeris DE421 through Skyfield (at 400 random places and days at most 6 seconds away). One official town agrees by now (Uccle, below). Somebody with a browser
   compares four more by hand; the addresses are in the comment of the test. Then the third box can be ticked.
2. `npm run check` as a whole, when nobody else is in the middle of a sentence. Then the last box.

**Next step:** the tables, then `npm run check`.

**Decisions**
- *The flag "the weather was asked" is written although the door spoke of the sun*: a flag that is missing would tell the server the same as one that is there. The phone keeps for itself (`outing.weather`) that the question is still open and asks it on the next walk of the week.
- *The way to walk is read in `state/way.ts`*, because the door has to know it too and features do not import each other.
- *On narrow phones and with large letters Wick's bubble at the door lies below him over the whole width*: beside him it was up to seven rows high and lay over the hearts.
- *A phone that is still set to another country:* the sunset of the noon that is closest to the noon of its clock. More than ten hours apart the word before sunset may be missing; that it is dark is known everywhere.

**Looked at by 2026-12-30-a:** every invented town of the attack (canal, peninsula, island, harbour, one street, half a lake, no public ground, railway, 40 ditches; Madrid, Tromsø, Quito, the date line; 400 and 2,000 m) was asked
for every place and for 600 to 3,000 visitors. What was wrong, and is repaired with a test each:
- *Ditches vanished* (the last paragraph of step 3 had been left out). Not only on large globes: rounded to whole metres, a band of 3 m lost 4 % at 2 m steps too. The phone now draws water with steps of 1.5 m, and the server makes no stream narrower than 5 m. The biggest town stays far below the time limit of its test.
- *Visitors stood in private gardens* (one in five, when the family was not on a street) *and 5.4 m from the middle of a big road or railway.* Now they wait at the path, in the park or at the street, at first within 28 m, then 45, then 70; `standable` knows the 10 m from big roads. The same for the wind and for creatures beside a well.
- *A street on the border of two squares had nobody on it.* A village with one street became the invented meadow that way. `atBorderOf` in `places.ts` looks again where a square stayed empty; all other places are where they were. The town of the tests has 10 % more places.
- *A corner of a lake a hair beside a line of the inner grid* could turn land into water (`Areas`, rounding).
- *"It is dark outside" was said a minute after sunset* (in Tromsø in January two hours too early) *and never in the morning.* The sentence is now true from sunset to sunrise: "The sun is asleep", "El sol duerme". New `isNight` (six degrees below the horizon) for the way to school in December, for the time after midnight and for a winter without sun. 300 random places and moments agree with DE421.
- *One official table is compared:* Uccle, Royal Observatory of Belgium, 14 May, 21 September and 16 December 2027: the same minute. The rows were read in the excerpt of a search engine, the page itself is not reachable from that machine.
- *The lantern of home and the gate* could stand in the grass at the edge of a canal (`stage/globe/places.ts`), because they only asked for `walkable`. Children run to them too: `isDry`.
- New picture with water in a real 3D town: `stage/globe-water` (`npm run e2e -- stage -g globe-water`).

Seen, and left alone: on the smallest phone without the 3D picture the round portrait in the middle lies half behind the round buttons (`OnStage.tsx`, T-037 replaces this picture). A phone that is more than ten hours away from the place of its globe may miss the
word before sunset.
