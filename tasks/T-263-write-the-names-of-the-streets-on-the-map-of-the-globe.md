---
id: T-263
title: Write the names of the streets on the map on which a grown-up places the globe
phase: 2
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 09:23
by: 2026-12-30-a
needs: [T-071]
files: [packages/core/src/api.ts, apps/server/src/atlas/osm/names.ts (new), apps/server/src/atlas/osm/sort.ts, apps/server/src/atlas/osm/convert.ts, apps/server/src/atlas/osm/limits.ts, apps/server/src/atlas/cache.ts, apps/server/src/atlas/index.ts, apps/server/src/atlas/synthetic/town.ts, apps/server/test/adapters/atlas-osm.test.ts, apps/server/test/adapters/atlas-limits.test.ts, apps/mobile/src/features/place-globe/cells.ts, apps/mobile/src/features/place-globe/names.ts (new), apps/mobile/src/features/place-globe/painter.ts, apps/mobile/test/features/place-globe.test.ts]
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
- [ ] A square of the test server has names, and they stand on the map in all three sizes without touching each other.
- [ ] Moving the map stays as smooth as before (the paint of a square with 3,000 names takes less than 100 ms more).
- [ ] A square without names, and one with names in letters that the font does not know, look as they do today.

## Where it stands
Just started.
