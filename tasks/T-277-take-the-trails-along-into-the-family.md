---
id: T-277
title: Take the trails along when a phone moves into the family
phase: 2
tier: sonnet
size: S
area: server
status: done
needs: [T-068]
files: [packages/core/src/guest.ts, packages/core/src/state.ts, packages/core/src/rules/trails.ts, packages/core/src/rules/quest-board.ts, packages/core/src/engine.ts, packages/core/test/saves.test.ts, apps/server/test/play/import.test.ts, docs/GAME_DESIGN.md]
verify: npx vitest run --project core saves && npx vitest run --project server play/import
parts: []
---

## Goal
Somebody who slipped away leaves a trail, and the globe says how many metres are left until it shows up again. Also the legend of a full family jar comes by a trail. When a phone without an account joins a family, `adoptGuest` leaves all trails behind: the promise *"What was found here comes along"* breaks for the one creature that the child is
walking after at that moment. Found by the review of the rules on 30 December, and moved here by the second pair of eyes of T-068.

## Read first
- `packages/core/src/guest.ts`: `adoptGuest`, above all how it treats `personal` (`promised`): only what can exist, and never something that a made-up save could use to get rare creatures
- `packages/core/src/rules/trails.ts` and `Trail` in `packages/core/src/state.ts`

## Steps
1. `next.trails`: from the save, at most `BALANCE.spawn.maxTrails`, one for each species, only species that exist. A new `id` from `next.nextUid++`, `metersLeft` between 0 and the longest trail that the rules make, `mistShare` like for `personal`, `expiresAt` cut to what the rules give.
2. What is rare is only believed when the save knows it: `prismatic` is `false`, and a legend comes along only when it is among the promised ones, or when the family quest of the save that brings it was finished.
3. Whoever is met at the end of such a trail came from a phone that nobody has checked. So the creature is `bound`, like everybody else who moves in: a mark on the trail that the meeting hands on, or the simplest other way that is safe.
4. Tests in `saves.test.ts`: an honest trail comes along with its metres; a made-up save with ninety trails, a legend and a trail of minus five metres gets nothing that it should not; the friend at the end of the trail cannot be traded.

## Easy to get wrong
- `leaveAccount` keeps the trails already. Only the way into an account loses them.

## Done when
- [x] The tests above are green.
- [ ] `npm run check` is green. (For whoever leads: all parts that touch these files are green, see below.)

## Where it stands
**Built and looked at (30 December).** The rules work, there is nothing to see on a screen.

- `takeTrails` and `mayCome` in `guest.ts` decide who comes along. `Trail.bound` goes from the trail to the visitor, the meeting, a second trail and the friend (`rules/trails.ts`).
- Beyond the steps: a visitor of the kind `trail` in `personal`, who has come to the end of its trail, comes along as a trail of 0 m. A guardian on a trail is refused, because the rules never make one.
- `expiresAt` is ten years from now, as for `personal`, and not the smaller one of two dates: a phone with a wrong clock would lose its trails otherwise.
- Green: `saves` (25, five of them new), `play/` of the server (53), all types, biome on the four files.
- All 548 tests of `packages/core` are green as well. `npm run check` was not run as a whole: that is for whoever leads.

**Looked at by 2026-12-30-a** (second pair of eyes, 30 December, 10:40 UTC). Changed, each with a test:
- The jar of point 2 below is closed: a quest that was begun on the phone and brings somebody carries `QuestState.bound` (`takeQuests` in `guest.ts`), and `collect` in `rules/quest-board.ts` hands it on to the legend of a family jar, also through `leaveOwnJar` of the server, and to the legend of a festival.
- Whoever was being met when the phone was closed was forgotten. Now it comes along: a trail of 0 m, or a guardian back at its stage, with the cleared Mist still gone (`justMet`).
- An id in a save that cannot be turned into letters (`{"toString": 1}`) ended the import with an unexpected error, also for creatures, quests and seeds. Now it is nobody.
- Tried and in order: 200,000 trails (a quarter of a second), the same save three times at once, the mark in the database, slipping away again in the family.
- Green: all of `packages/core` (551), 848 tests of the app, `play/`, `trades/` and `family-jar` of the server (174), all types, biome on the files.
- Both decisions of the lead (at the end of this page) are built: `mayCome` asks a legend for its free globe alone, and the legend of a full jar is followed in a test from the trail to the friend, who cannot be traded. Not only a full jar carries the mark, but every jar that was begun: otherwise one that is a metre short does the same.

**What the builder left to look at:**
1. (Decided and built, see below.) Step 2 as it is written leaves an honest wild legend behind: a globe is free, a legend of its edge slips away, and no family jar was full yet. Asking only for the free globe would bring it along. This is a decision, so the letter of the step was kept.
2. (Closed, see above.) A jar that a guest has filled but not opened brings its legend when the account opens it (`quest.claim`, or `leaveOwnJar` in `apps/server/src/services/import.ts`). That trail is made by the account and has no mark, so this legend can be traded. It was so before this task. A mark on the jar of the save would close it.

## Decided by the lead (30 December, 10:40 UTC), for whoever looks at it now
- **A legend that slipped away on a free globe comes along, also without a finished family quest.** An honest family must not lose the greatest moment of its walk because it opened an account. The mark `bound` is the answer to a made-up save: that friend is never traded, so nobody but the liar has anything from it. So `mayCome` asks for the free globe alone (step 2 above is wrong there)
- **A jar that came along full and unopened marks what comes out of it.** Its legend is `bound`, too, all the way from the trail to the friend. One mark on the imported jar is enough, and a test for it: guest save with a free globe and a full jar, account, `quest.claim`, meeting, friend, `mayTrade` says no
