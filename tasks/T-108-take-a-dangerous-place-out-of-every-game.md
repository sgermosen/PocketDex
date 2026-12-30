---
id: T-108
title: Take a dangerous place out of every game within a day
phase: 2
tier: sonnet
size: L
area: app
status: done
needs: [T-066, T-109]
files: [packages/core/src/api.ts, packages/globe/src/types.ts, packages/globe/src/map/join.ts, packages/globe/src/map/ground.ts, packages/globe/src/map/build.ts, packages/globe/src/map/quiet.ts (new), packages/globe/src/index.ts, packages/globe/test/quiet.test.ts (new), apps/server/src/db/migrations/013_quiet.sql (new), apps/server/src/services/quiet.ts (new), apps/server/src/services/atlas.ts, apps/server/src/services/index.ts, apps/server/src/routes/public.ts, apps/server/src/cli/quiet.ts (new), apps/server/src/cli/index.ts, apps/server/test/quiet.test.ts (new), apps/mobile/src/contracts/services.ts, apps/mobile/src/services/net/client.ts, apps/mobile/src/services/shared/keys.ts, apps/mobile/src/state/regions.ts, apps/mobile/src/state/device.ts, apps/mobile/src/state/start.ts, apps/mobile/src/features/globe/WaysSheet.tsx, apps/mobile/src/features/globe/NotHere.tsx (new), apps/mobile/test/regions.test.ts (new), apps/mobile/test/net-client.test.ts, apps/mobile/test/support/server.ts, packages/i18n/src/en/home.ts, packages/i18n/src/es/home.ts, e2e/globe.spec.ts, infra/README.md, docs/DEPLOYMENT.md, docs/COMPLIANCE.md, docs/ROADMAP.md, docs/legal/SAFETY_CONCEPT.md, docs/legal/DATA_MAP.md]
verify: npx vitest run --project globe && npx vitest run --project server quiet public cli && npx vitest run --project mobile regions device net-client && npm run e2e -- globe
parts: []
---

## Goal
A bank has broken away, a playground has become a building site, a wasp nest hangs in a tree. The map cannot know that. Today such a place cannot be taken out of the game, and a phone that has its map never asks for it again (gap G11, class B: before the store pages open on 22 March 2027). Afterwards one line at the server is
enough for everybody, one touch is enough for the own phone, and a map that somebody has repaired arrives, too.

## Read first
- "A wrong or dangerous place on the map" in `infra/README.md`; row "Quiet places" in `docs/ROADMAP.md` section 5; `docs/legal/DATA_MAP.md` section 4
- `apps/server/src/services/atlas.ts` (all), the atlas route in `routes/public.ts`, `apps/server/src/atlas/tile.ts`
- `apps/mobile/src/state/regions.ts` (all), `news()` in `state/start.ts`, `loadRegions` in `state/device.ts`, `setMap` in `state/world/store.ts`
- `packages/globe/src/map/join.ts`: `joinPacks`, `mover`. `Ground.standable` as T-109 has left it

## What is there already
- `GET /v1/atlas/12/:x/:y` → `AtlasPack`, all shapes in metres from the south-west corner of the square. `AtlasCache.tile(x, y)` packs it once and keeps it for an hour in memory, with an `etag`; `alreadyHas(request, reply, etag)` answers 304. No session, no log line with the square
- `tileAt(x, y)` → `Tile { id, origin, width, height }`, `toMetres(tile, { lat, lng })`
- **Everybody who waits somewhere is asked for with `ground.standable(x, y)`:** places, wells, visitors, trails. One more condition there reaches all of them. Creatures are counted by slot, so a square without a place harms nothing
- `createRegions(local, net)` → `{ load(globe), forget() }`. What is on the phone is never renewed. Keys with the prefix `region/` stay out of the database and out of every backup, and `forget()` empties them when the globe goes away
- `net.call(route, { params })` always reads the whole answer; the phone keeps no HTTP cache (`cache: 'no-store'`)
- `news()` runs at the start, when the app comes to the front and when the network is back. `device.onMap` → `world.setMap(globe, packs)` draws a new map; a running walk goes on
- `askOnce()` (T-066); the page `legal` with `text: 'before-the-first-walk'` names our mailbox for unsafe places and asks for a description in words
- Commands of the server: `CliCommand`, `withDb`, `UsageError`

## Steps
1. **Form.** `AtlasPack.quiet?: Array<{ x: number; y: number; r: number }>`: "Here nobody waits: circles in metres". Missing when there is none, so that every map of today keeps its `etag`.
2. **The rule**, once, on the phone. `joinPacks` moves the circles into the globe, `GlobeMap` gets `quiet`, `standable` refuses inside. Nothing else changes: people walk there as before, only nobody calls them.
3. **The list on our server.** `013_quiet.sql`: `quiet_places(id UUID, lat, lng DOUBLE PRECISION, radius_m INTEGER, why TEXT, until DATE, created_at BIGINT)`. `Quiet` in `services/quiet.ts`: `add`, `list`, `remove`, `of(tile)` = all circles that touch this square, also those whose middle lies in the neighbour, rounded to whole metres. `AtlasCache` adds them **after** the source, never into the map
   folder. These are public places that a person of our team has written down, never the place of a family; who told us stands nowhere.
4. **`game quiet`** (`cli/quiet.ts`): `quiet add LATITUDE LONGITUDE METRES WHY [UNTIL]`, `quiet list`, `quiet remove ID`. 10 to 300 metres. `WHY` is one of `building water traffic animals crowd private other`, no free text. Without `UNTIL` one year; `list` marks what ends within 30 days. After `add` it prints the square, a link with a pin at openstreetmap.org to look again, and "On all phones
   within a day". An `UNTIL` that has passed counts as removed.
5. **Phones ask once a day.** `NetService.renew(route, options, tag)` → `{ reply, tag } | null`: sends `if-none-match`, `null` for 304; same repeats, same time limits as `call`. `regions.renew(globe)` asks for each square whose last question is 20 hours old (now: that nobody has asked for on this day), remembers tag and time under `region/news`, keeps the old pack when anything fails, and answers `null` when nothing is new. `news()` calls
   it only with `region: 'ready'` and **without a running outing**: nobody disappears in front of a child. New packs → `maps.emit`. The limit of the route: 120 an hour was meant for "a few times a year"; 600 now.
6. **"Not here", on this phone at once.** At the end of `WaysSheet`, only while the live map runs: a row with the teacup of the grown-ups, *"Is a place here not safe?"* → `askOnce()` → `NotHere` in the same sheet: everybody within 150 m, nearest first, portrait or well with the distance, button *"Nobody waits here"*. `quietSpot(globe, pos, 40)` (`packages/globe/src/map/quiet.ts`) → `{ id, x, y, r }`, a circle in
   metres of its square, so it stays right when the globe is moved. It is kept under `region/quiet`. `regions.load` puts it into the pack. The map is drawn anew at once. Then: *"Done, on this phone. Tell us, too, then it is true for everybody."* → `nav.push('legal', { text: 'before-the-first-walk' })`. A second row *"Forget my quiet places"* appears when there are any.
7. **Tests.** Globe: a circle empties its squares and moves the others, a well goes away, visitors stay out (200 seeds), a circle at the seam of two squares. Server: a square without circles is letter by letter the same and has the same `etag`; a circle at a corner is in all four; `until` yesterday; the command with wrong words. Phone: one question a day, 304 writes nothing, offline keeps the map, during an outing nothing changes,
   the own circle survives a new pack and goes away with the globe, **no request carries it**.
8. **Documents.** `infra/README.md`: the section begins with the command; correcting the map comes second and now reaches every phone. DEPLOYMENT 8, row "A wrong place on the map": within a day. COMPLIANCE G11, SAFETY_CONCEPT decision 7, rows "Private and closed ground", section 7, "A place on the map". DATA_MAP 4: the square is asked for **once a day**. ROADMAP: take the row out.

## Easy to get wrong
- Never fill a letter with the position of the phone, not even as a suggestion. People describe the place in words
- `kept?.id === id` must stay: a pack of an older version of the app has no tag. It is asked for with `null` and gets a whole answer once
- The radius of the operator is about the danger. A creature can be greeted from 45 m (`BALANCE.reach.interactM`), so nobody has to come closer than the edge of the circle
- Two server processes: each one keeps a square for an hour. That is fine, do not build a message for it
- A globe where the circles leave fewer than eight places gets the invented meadow, and the live map stays off (T-109)
- Texts for grown-ups, calm, without blame: nobody has done anything wrong

## Done when
- [x] Checklist 9.5 played on a real phone or in the browser harness with a moved clock: `quiet add` on Monday, on Tuesday nobody waits there, the phone had the map before. Write down what you did in your page of the journal
- [x] `git grep -n "never asks\|never ask for it again\|same square twice"` finds nothing that is no longer true
- [x] A second agent has read what leaves the phone in this change
- [ ] `npm run check` is green as a whole: for the lead, not run here
- [x] Pictures of the sheet in both languages were looked at

## Seen from outside
**Seen from outside** (2026-12-29-a, T-117). These things have changed today, in files that you name as well. All of it is pushed, and I do not touch these code files any more:
- `services/atlas.ts`, `load`: a square that nobody has made answers **404 `notFound`** at once, without `retryAfter`. For `regions.renew` it is a failure like every other one: the old pack stays.
- `services/net/client.ts`: a `retryAfter` above 60 seconds ends a call at once (`LONGEST_WAIT_S`). `renew` should go through the same loop.
- `state/device.ts`: `show(globe, packs)` instead of `maps.emit(globe, packs)`. It remembers what can be seen, so that a slow network never puts the meadow over streets.
- **Production reads files from now on** (`ATLAS_PROVIDER=files`): the squares of a country are made beforehand with `game maps`, and a corrected map comes with the next run, every half year. So your command is the only quick way. In `infra/README.md`, "A wrong or dangerous place on the map", I change only how the corrected map gets to the server. The beginning of the section is yours.
- An empty square (the open sea, or a region that the map service did not know) counts as fresh for one day at the server, so with your step 5 a family gets its streets a day later without doing anything. Please keep asking for empty squares, too.
- `SAFETY_CONCEPT.md`, decision 7, still says *"The map itself is repaired within days."* With files that is no longer so by itself: *"The map itself is repaired with its next run, at the latest after half a year, and where it matters by hand within days"* ([how](../infra/README.md#a-wrong-or-dangerous-place-on-the-map)).

## Where it stands
Everything of steps 1 to 8 is built: the command, the circles in the map, asking once a day, "Is a place here not safe?" in the sheet of the ways, the documents. Checklist 9.5 was played, see the page 2026-12-30-a of the journal.

**Other than in the steps, with the reasons in the journal:** the own places lie in the secure storage and not under `region/quiet`; one button below the list instead of one in each line; the list says the side as well.
**Files outside of the list above:** `packages/globe/src/map/meadow.ts`, `packages/globe/README.md`, `packages/globe/test/relief.test.ts`, `packages/core/src/api.ts`, `apps/server/src/atlas/tile.ts` (`squareOf`), `apps/server/README.md`,
`apps/mobile/src/contracts/state.ts` and `state/index.ts` (`quietPlaces`, `keepQuiet`, `forgetQuiet`), `state/world/store.ts`, `features/globe/around.ts` with its test, the tests `device`, `world-loop`, `ui/outside`, `docs/guides/ADD_A_SCREEN.md`.

**Looked at by 2026-12-30-a (second pair of eyes):**
- *What leaves the phone:* read line by line. The daily question carries the number of the square, the name of the last answer (the same for everybody who has this square) and the version of the app; no session, no own place. Nothing of it is
  written down, neither at the front door (all headers are left out there) nor in the server. The own places are read in `regions.ts` only and end in the map in memory.
- *Repaired, each with a test in `apps/mobile/test/regions.test.ts`:* a phone asks once on every calendar day instead of every 20 hours, otherwise Monday's danger could last until Wednesday; a globe with one square that nobody has made lost all its
  streets at a start without a network, and "Nobody waits here" waited for that square; a full phone did not draw the new map; a square that arrived after its globe was removed was still written down.
- *Repaired in the sheet:* a double tap on "Is a place here not safe?" also touched "Nobody waits here" below the same finger (`FirstMoments`, now in `ui/index.ts`). VoiceOver and TalkBack hear that it is done. Spanish said "nobody else waits
  there"; hint, button and "straight ahead" are clearer.
- *New in `e2e/globe.spec.ts`:* double taps, and the whole way in Spanish on the smallest phone without a network, left-handed, calm, large letters, a known friend in the list, and nobody close by. The test of the greeting now expects the price that the button names, because chance may send somebody rare.

**Not tried:** a real phone (T-005). `npm run check` as a whole is run by the lead; types, biome and the unit tests of globe, server, mobile and i18n for these files are green.
