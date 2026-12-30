---
id: T-320
title: End only the pause that the page has shown
phase: 2
tier: sonnet
size: S
area: server
status: open
needs: [T-063, T-106]
files: [packages/core/src/routes.ts, apps/server/src/routes/console-families.ts, apps/server/src/services/pauses.ts, apps/server/test/console/pauses.test.ts, apps/admin/src/pages/players/dialogs.tsx, apps/admin/test/fake/handlers.ts, docs/SECURITY.md]
verify: npx vitest run --project server console/pause && npx vitest run --project admin
parts: []
---

## Goal
Two colleagues can have the same player open. Tom changes the reason of a pause, Mia still has the page from before, and her *End the pause* ends what Tom has just decided, although she never saw it. A pause has to end only when the one who ends it knows which one it is.

## What is there already
- `PauseRequest` in `packages/core/src/routes.ts`; `Pauses.end` and `endFamily` in `apps/server/src/services/pauses.ts`; the route in `routes/console-families.ts`; the dialog in `apps/admin/src/pages/players/dialogs.tsx` (about line 161)
- The console has words for `conflict` already: *something has changed, look again*. `apps/server/test/console/too-late.test.ts` shows how a test lets two colleagues decide at the same moment
- `AdminPlayerRow.pause` is the pause that the page shows

## Steps
1. `PauseRequest`, second variant: `{ suspended: false; reason: string; seen: { at: string | null; why: PauseReason | null } }`, with the type of `AdminPlayerRow.pause`. The schema stands in `routes/console-families.ts`.
2. `Pauses.end` and `endFamily` compare `seen` behind the lock with `paused_at` and `paused_why` of this player and answer `refuse('conflict')` when one of both is different. A new reason counts, although `paused_at` stays the same.
3. `endFamily` leaves everybody alone whose own reason is `danger` when the reason that was seen is another one.
4. `dialogs.tsx` sends the pause of the player that it has loaded. After `conflict` the page loads anew by itself, so that the next look is a true one.
5. The pretend server of the console (`apps/admin/test/fake/handlers.ts`) gives the same answer.
6. One sentence in point 9 of `docs/SECURITY.md`.

## Easy to get wrong
- Whoever was paused before T-088 has no reason in the database: `null` is a value of its own, and the pause has to end all the same
- An older console in an open tab sends no `seen` after an update of the server. The answer is `conflict` then, never an end

## Done when
- [ ] Test: Mia has the page of a pause for `robot` open, Tom changes the reason to `danger`, Mia ends the pause: 409, still paused, no letter. The same for a whole family
- [ ] `npm run walk -w @game/admin -- --only pauses` is green, and somebody has looked at the picture after a conflict
