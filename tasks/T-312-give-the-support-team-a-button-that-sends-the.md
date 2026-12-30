---
id: T-312
title: Give the support team a button that sends the letter with the delete link once more
phase: 2
tier: sonnet
size: S
area: admin
status: open
needs: [T-086, T-106]
files: [packages/core/src/routes.ts, apps/server/src/services/consents.ts, apps/server/src/routes/console-families.ts, apps/server/test/console/families.test.ts, apps/admin/src/lib/audit.ts, apps/admin/src/pages/players/player.tsx, apps/admin/test/fake/handlers.ts, docs/legal/SAFETY_CONCEPT.md, infra/README.md]
verify: npx vitest run --project server console/families && npx vitest run --project admin
---

## Goal
A parent whose link is lost or older than 30 days writes "delete the profile of my child". A colleague with the role `support` cannot help: the only way is a command on the server of the families (`apps/server/src/cli/second-letter.ts`), so the parent waits for the one person who has the key of that machine. And the command leaves no line in the log.

## What is there already
- `consents.writeAgain(address)` marks the letter as not written yet, and the job writes it again (T-079). Its only caller is the command
- `docs/legal/SAFETY_CONCEPT.md` and `infra/README.md` send people to the terminal

## Steps
1. `packages/core/src/routes.ts`: `'POST /admin/api/players/:id/second-letter'` with the answer `{ letters: number }`, allowed for `support` in `ADMIN_ACCESS`.
2. `apps/server/src/services/consents.ts`: `writeAgainFor(t, kidId)` for the newest consent of this child, only when there is somebody who can read it. It gives back the number of letters.
3. `apps/server/src/routes/console-families.ts`: the route beside the pause, with `staff.guard`, a limit (one letter for a child in an hour, so that nobody fills the mailbox of a family), and a line `letter.again` in the log with the id of the child. **No address in the answer, in the log or on the screen**: the colleague reads only how many letters go out.
4. The console: a button on the page of a child, with the sentence that says who gets the letter and what it contains.
5. For a family whose grown-up is paused for `danger` the letter does not go to that person: read `services/pauses.ts`, and test it.
6. The two documents name the button first, and the command for the day on which the console is down.

## Done when
- [ ] A colleague sends the letter, the log has a line, and nobody sees an address
- [ ] Tests: twice in an hour, a child without a grown-up who has an address, a paused grown-up, the role `viewer`

**Seen from outside** (2026-12-30-a, 15:10 UTC): step 5 needs no question of its own any more. `mayHear` in `services/letters.ts` says who gets a letter, for every letter, and `families.needSay` who decides about a child.
