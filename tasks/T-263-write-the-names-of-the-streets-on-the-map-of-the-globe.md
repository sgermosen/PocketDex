---
id: T-263
title: Write the names of the streets on the map on which a grown-up places the globe
phase: 2
tier: sonnet
size: M
area: app
status: done
needs: [T-071]
files: [packages/core/src/api.ts, apps/server/src/atlas/osm/names.ts (new), apps/server/src/atlas/osm/sort.ts, apps/server/src/atlas/osm/convert.ts, apps/server/src/atlas/osm/limits.ts, apps/server/src/atlas/cache.ts, apps/server/src/atlas/index.ts, apps/server/src/atlas/synthetic/town.ts, apps/server/test/adapters/atlas-osm.test.ts, apps/server/test/adapters/atlas-limits.test.ts, apps/mobile/src/features/place-globe/cells.ts, apps/mobile/src/features/place-globe/names.ts (new), apps/mobile/src/features/place-globe/letters.ts (new), apps/mobile/src/features/place-globe/painter.ts, apps/mobile/src/features/place-globe/use-streets.ts, apps/mobile/src/features/place-globe/MapView.tsx, apps/mobile/src/features/place-globe/Glass.tsx, apps/mobile/src/features/place-globe/MapPage.tsx, apps/mobile/src/debug/parade-rooms.ts, apps/server/src/atlas/osm/rules.ts, apps/server/src/atlas/synthetic/names.ts (new), apps/server/src/atlas/synthetic/lattice.ts, apps/server/test/adapters/atlas-town.test.ts, apps/server/test/adapters/atlas-service.test.ts, e2e/place-globe-names.spec.ts (new), apps/mobile/test/features/place-globe.test.ts]
verify: npx vitest run --project server adapters/atlas && npx vitest run --project mobile features/place-globe && npm run e2e -- place-globe
parts: []
---

## Goal
A grown-up who has found the town in the list looks for the own street on a map without a single name (T-071). Parks, water, and the round signs for libraries, museums, playgrounds and fountains help, but in a town of
right-angled blocks every street looks like the next one. With names the place is found in seconds, without giving the phone a position.

**Do it before the maps of whole countries are made (T-213):** the names have to be inside the squares, and an old square has none.

## What is there already
- A square of the map: `AtlasPack` in `packages/core/src/api.ts`. `roads: [{ c, p }]` without a name. Every list in it is optional for an app that is older or newer: `join.ts` of the globe and `cells.ts` only read what they know.
- The server reads the tags of every way in `osm/sort.ts` (`tags.name` is there), joins ways of the same class in `osm/roads.ts` and makes the square smaller in `osm/limits.ts` until it fits into 1.5 MB. `CACHE_VERSION` in `atlas/index.ts`.
- `place-globe/marks.ts`: `withRoom` leaves out what has no room, the most helpful first. `place-globe/painter.ts`: everything is painted once into a picture that is larger than its window; signs are drawn last, in points and not in metres.
- Skia draws a word with `canvas.drawText(text, x, y, paint, font)`; `canvas.rotate(degrees, x, y)` turns it. A font comes from `Skia.Typeface.MakeFreeTypeFaceFromData(await Skia.Data.fromURI(…))` with the file of Nunito that the app
  brings along (`apps/mobile/src/ui/theme/type.ts`). **It has no Greek, Cyrillic, Arabic or Japanese letters**, and Skia looks for no other font by itself: `Skia.FontMgr.System()` on the phone, nothing in a browser.

## Steps
1. **Server.** `osm/names.ts`, pure: from the ways of the classes `major` and `street` with a `name` a list `names?: Array<{ t: string; x: number; y: number; a: number }>`: the text (at most 40 characters), the middle and the angle in whole degrees
   (-90 to 90, so that nothing stands on its head) of the longest straight piece, once for every 400 m of the same street. Use `name:en` or `int_name` nowhere: the sign at the corner shows `name`. In `limits.ts` the names go last of all but before the
   houses. The invented town of the test server gets a few names too.
2. A square without the list stays valid. Raise `CACHE_VERSION`, so that no old square is taken for a complete one. Tell the task that makes the maps of the countries (T-213).
3. **App.** `cells.ts` keeps the names of a square. `names.ts`, pure: which of them are drawn at this scale: only when the piece of street is as long as the word, never over another word or a sign, big roads first. From about 0.12 points per metre on, that is a globe of
   1 km; below that only the big roads.
4. `painter.ts` draws them last: 11 points, `colours.inkSoft`, with a paper-coloured edge of 3 points below, turned like the street. A letter that the font does not have: leave the whole name out, no little boxes.
5. Pictures at 320 and 390 points and on a tablet, with globes of 200 m, 800 m and 2 km. Then ask somebody who does not know the project to find an address.

## Easy to get wrong
- A name of a street is a position. It comes from the server inside a large square and never goes anywhere else: not into a log, not into a word for the screen reader that is written down, not into a parameter of `nav`.
- The picture is painted in slices of 8 ms (`draw` is a generator): a `yield` after every few names.
- The same street is cut into many ways. Without joining them by name first, every block gets the word again.

## Done when
- [x] A square of the test server has names, and they stand on the map in all three sizes without touching each other.
- [x] Moving the map stays as smooth as before (the paint of a square with 3,000 names takes less than 100 ms more).
- [x] A square without names, and one with names in letters that the font does not know, look as they do today.

## Where it stands
**Built** (30 December, 10:30 UTC). All parts of `verify` are green since the last change (164 tests of the server, 56 of the app, 18 of the browser at 11:09 UTC). Step 5 was done by the second pair of eyes, who had not seen it being built; people with a real address come with T-005.

- **Server.** `osm/names.ts`: `cleanName` (40 letters, no control characters, no marks that turn the direction of writing, nothing without a letter or a number) and `namesOn` (joins the ways of a name, finds straight pieces, one word in the middle and more every 400 m to both sides). `rules.ts`, `hasSign`: big roads, streets and
  streets only for walkers (`highway=pedestrian`, class `path`), no railway. `limits.ts`: houses go first, then names. `CACHE_VERSION` is `v2`. A square of a town gets about 4 % larger.
- **A name has two more fields than step 1 planned:** `c`, the class of its street, and `l`, how many metres the street is straight around the word. Without them the phone could not know whether a word fits, or which road is large.
- **The invented town** has signs as well (`synthetic/names.ts`): the same long street has the same name in every square.
- **App.** `names.ts` chooses, `letters.ts` reads Nunito and knows how wide a letter is, `painter.ts` paints the words last. They grow with the letters of the phone up to 1.45 times. Quiet streets have names from 0.085 points per metre on and not from 0.12: on a phone of 320 points that is just the usual globe of 800 m.
- **Tests.** `atlas-osm`, `atlas-limits`, `atlas-town`, `place-globe.test.ts`, and `e2e/place-globe-names.spec.ts`: it compares the picture of the map with names, without them and with names that nobody can draw (Greek, Arabic, Japanese, frogs, 100,000 letters, a line break), and looks for every name in what the phone sends, logs and
  keeps in its state.
- **Measured** with the painter of the app, in Node without a graphics card, on a busy computer (medians of 15): with 3,007 names in one square 9 to 48 ms more for a picture on a phone (three pixels per point) and 36 to 92 ms on a tablet (two), for globes of 800 m to 2 km. The worst case, 3,612 names on a tablet at 800 m or 1 km, came
  to 86 and 103 ms. It is painted in slices, so nothing stops meanwhile. Nobody has measured it on a real phone.
- **The credit** below the map stays: the same licence covers the names. The kept squares on the phone have the names as well (`DATA_MAP.md`): without them the map would be mute when somebody opens it again.

**Looked at by 2026-12-30-a** (second pair of eyes, 10:30 to 11:30 UTC). Changed:
- **Names outside the glass could hardly be read** (contrast 2.6 to 1 below the white veil), and that is just where somebody finds the known street. As long as somebody is on the way through the streets the veil is less than half as thick: 4.6 to 1 (`Glass.tsx`,
  `searching`). A globe that lies where it stands looks as before.
- **A dense old town would have lost all names of its streets for walkers as soon as one single footpath had to go** to make the square smaller. Now a name goes only with its own street (`limits.ts`, `namesBeside`, with a test).
- **On a tablet with a globe of 2 km names of streets for walkers stood on nothing**: the ways themselves are drawn from 0.12 points per metre on, and now their names as well (test).
- **The choice of the words was one long piece of work** (30 ms without a compiler, as Hermes works, on a computer; many times that on an old tablet). It makes pauses now like everything else in the painter, and the letters are given back to the phone when the map closes.
- **Measured again** in time of the processor, so that other programs do not count: 5 to 46 ms more on a phone and 32 to 63 ms on a tablet, with 3,007 names.
- New pictures: `moved` and `large-letters-moved` (a finger has pushed the map, so the words of the page are gone), and the scene `screen-place-map` of the real apps with the letters of half of Europe.
- **In the real Android app** (emulator, 11:13 UTC) the font of the app is read and has all these letters: the scene says so by itself. **The map itself stays empty on that emulator**, as everything that Skia draws (T-034 has seen it too): the app is translated there from ARM, and
  Skia finds no graphics card (`GrDirectContexts::MakeGL failed` in the log). That is over since 11:48 UTC: without the 3D picture Skia finds
  its graphics card there, and **the map with its streets, the globe, the pin and the names in all their letters (Łąka, Ёлочки, Straße, Búho) stands in the real Android app as in the browser** (`npm run look -- phone -g "without 3D: screen-place-map"`). How it feels under two fingers only a real phone can tell (T-005, line V10 of the sheet in `apps/mobile/README.md`).
- **In the real iPhone app** (simulator, 11:22 UTC) the map stands there with its names, *Calle del Búho* with its accent, and all letters of the scene are known.
- `DATA_MAP.md` is right about the names inside the kept squares: the square and the place of the globe lie on the phone anyway, so the words say nothing new.

**Look at first:** the pictures of `place-globe-names`, and a real town as soon as somebody has a map service (T-213): all words so far come from the invented one.
Nunito has Cyrillic letters, other than *What is there already* says, so Bulgaria has its names. Greece sees the map without them, as this task wanted it for letters that are missing.
