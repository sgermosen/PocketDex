---
id: T-284
title: Show on the globe what is special here and now: the festival and the three neighbours
phase: 2
tier: sonnet
size: M
area: app
status: open
needs: [T-053, T-180]
files: [apps/mobile/src/stage/scenes/colours.ts, apps/mobile/src/stage/globe/GlobeScene.tsx, apps/mobile/src/stage/globe/Landmarks.tsx, apps/mobile/src/stage/globe/MapLayer.tsx, apps/mobile/src/stage/clay/camp.ts, apps/mobile/src/features/globe/*, apps/mobile/src/features/encounter/Meeting.tsx, apps/mobile/src/features/album/clues.ts, apps/mobile/src/features/album/SpeciesScreen.tsx, apps/mobile/src/features/album/AlbumScreen.tsx, apps/mobile/test/features/globe.test.ts, apps/mobile/test/features/album.test.ts, packages/i18n/src/en/album.ts, packages/i18n/src/es/album.ts, docs/GAME_DESIGN.md]
verify: npx vitest run --project mobile globe album && npm run e2e -- globe
parts: []
---

## Goal
Two rules make a walk special, and nobody can see either of them. During a festival other creatures come, but the globe looks as on any other day: the festival lives on its poster and behind one button. And around every home three kinds of creatures are met four times as often, so two families in two towns have different neighbours, but no screen says so.
After this task the world itself tells both.

## What is there already
- `activeEvents` in `@game/core`. Every festival has `theme` with an icon, sky, accent colour and particles (`packages/content/src/festivals/*.ts`). In the app: the button in `features/globe/Side.tsx`, a row in the quests, the stall, the poster (T-053)
- `themeOf(realm)` in `stage/scenes/colours.ts` is the one place where all scenes take their colours from. `stage/globe/GlobeScene.tsx` has the air (`<Air kind=...>`), `bunting()` in `stage/clay/camp.ts` is a garland that so far only hangs above Cheer-Offs
- `useMusic('festival')` only in `features/festival/FestivalScreen.tsx`
- `regionStars(content, realm, flavour)` in `packages/core/src/spawn.ts`: three first forms per globe, four times as often. `flavour` is a number from 0 to 63 that the server and the phone know already (`flavourOf` in `packages/globe/src/placement.ts`; the state of the game has it). `grep` finds no use of `regionStars` in `apps/mobile`

## Steps
1. **The festival on the globe.** While one is on: a garland in its colours on the house of the family and at the Memory Well, its particles in the air in small numbers, a breath of its accent colour in the light. Below the open sky and in the small globe that stands on the shelf.
2. **The festival in the ears.** A meeting with a creature of the festival has the music `festival`. The globe keeps its own.
3. **The neighbours.** On the page of a creature in the album: *Often around your globe*, with a small house as picture, for the three of this globe. In the album of a globe the same picture on their three tiles, also before they were met: a face in the Mist that is known to live here is a reason to walk. Both languages, read aloud.
4. When a globe is entered for the first time Wick says one sentence about it, once: "These three like it here", with their three pictures (Mist or true colours, whatever the family knows).
5. Tests: the three on the page are exactly those of `regionStars`; no garland on an ordinary day; two festivals at the same time show one garland, always the same one.
6. `docs/GAME_DESIGN.md`, section 3, says where it can be seen.

## Easy to get wrong
- `Landmarks.tsx`, `GlobeScene.tsx` and the small globe were in the hands of T-180 when this was written: do not begin before it is `done`. Steps 2 and 3 touch none of its files
- **`flavour` stays what it is.** Do not work out neighbours from water, parks or streets on the map: the server would have to know them, and with them something about the place (house rule 4). Never show the number, and never write it into a log
- "Your globe" and never "your town", also in Spanish. Nobody shares this in a picture of the photo spot
- **No hurry** ([the charter](../docs/ENGAGEMENT.md)): no days left, no "only now". Every festival comes back every year
- The map is built from the colours of the theme and takes seconds: change light, air and garland, but do not build the map again when a festival begins at midnight (`MapLayer.tsx`)
- The iPhone does not like children that come and go in the middle of a node (T-099, *Seen from outside*): the garland is always there and only visible or not
- The simulator of balance knows `regionStars` already. Nothing in `balance.ts` changes

## Done when
- [ ] The picture of the globe on a day with a festival can be told from an ordinary day, for all festivals, by day and at night
- [ ] The three neighbours can be seen in the album and on their pages, and the test of step 5 is green
- [ ] `npm run e2e -- globe album` is green, and the pictures of both languages and of the largest letters were looked at

**Seen from outside** (2026-12-29-a, T-053, 12:15 UTC): `features/globe/Side.tsx:24` asks the clock of the phone which festival is on (`services.clock`), the rules and the poster ask the day of the game. After a flight to the west on the last evening the button still says
"Festival of Home Lights" and leads to the poster of "Lantern Friends", which has not begun; played on 30 December with `g.setTime('2028-01-08T00:20+01:00')`, then `g.setTime('2028-01-07T18:40-05:00')`. The repair is one line, `activeEvents(content, clockOfDay(player.day.dayKey))`,
as in `features/quests/QuestsScreen.tsx`, and the story to copy is "after a flight to the west" in `e2e/quests.spec.ts`. Not done here, because T-098 has that file. `features/album/AlbumScreen.tsx:291` asks the phone as well.

**Seen from outside** (2026-12-29-a, T-281, 15:20 UTC): the way is heard since today, and `features/globe/use-walk-sound.ts` takes the air from `theme.particles` of the globe. When a festival brings its own particles onto the globe, give the same word to both,
the picture and `soundAround`: `kindness-week` lets it rain, and rain that is seen has to be heard. Nothing else is needed, and nothing here wants a second loop: there is one sound beside the music at most, and a test counts them (`e2e/globe-sound.spec.ts`).
