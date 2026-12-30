---
id: T-277
title: Take the trails along when a phone moves into the family
phase: 2
tier: sonnet
size: S
area: server
status: taken
since: 2026-12-30 10:29
by: 2026-12-30-a
needs: [T-068]
files: [packages/core/src/guest.ts, packages/core/test/saves.test.ts]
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
- [ ] The tests above are green.
- [ ] `npm run check` is green.

## Where it stands
Not begun.
