---
id: T-145
title: Let a family change a friend code, and let a no stay a no
phase: 2
tier: opus
size: M
area: server
status: open
needs: [T-080, T-062, T-063]
files: [packages/core/src/routes.ts, packages/core/src/api.ts, apps/server/src/db/migrations/014_no_thanks.sql (new), apps/server/src/services/friends.ts, apps/server/src/services/friends-table.ts, apps/server/src/services/approvals.ts, apps/server/src/services/players.ts, apps/server/src/routes/friends.ts, apps/server/test/friends/codes.test.ts, apps/server/test/friends/attacks.test.ts, apps/server/test/friends/no-thanks.test.ts (new), apps/mobile/src/features/friends/ChildFriends.tsx, packages/i18n/src/en/friends.ts, packages/i18n/src/es/friends.ts, docs/legal/DATA_MAP.md, docs/legal/SAFETY_CONCEPT.md, docs/SECURITY.md]
verify: npx vitest run --project server friends/ leaving && npm run e2e -- friends
parts: []
---

## Goal
A friend code never changes, and a no is forgotten. If the code of a child gets around (a photo of the screen, a list in a class), everybody who has it may ask three times in every week, for ever, and each of them appears in the list of the child as soon as a grown-up over there
agrees. The game is not in danger, because nothing happens without the own grown-up. But a child should not have to say no again and again, and a family needs a way to close a door for good.

## Read first
- `apps/server/src/services/friends.ts` (all of it) and `friends-table.ts` (`statusFor`: what each side sees), "Decisions" and "Found by the second pair of eyes" in `tasks/T-080-*.md`
- `apps/server/test/friends/attacks.test.ts`: two children do the same at random, and nothing that they get may tell that somebody waits. This task needs the same test for "somebody has said never again"
- `apps/server/README.md`: "Add a route", "A new area must not forget"

## What is there already
- `players.friend_code`: eight signs of `newCode()` in `lib/codes.ts`, unique, made in `Players.create` in a loop that tries again when a code exists. Shown by `GET /v1/me`
- `DELETE /v1/friends/:id[?player=]` ends, declines and takes back, for a grown-up also with an own child. `POST /v1/approvals/:id { approve: false }` removes the request for both
- `friend:ask:<hash>` in `attempts`: three asks to the same person in a week. A full list of a child (`around` in `friends.ts`) cuts requests that nobody can see first
- A paused player is hidden with one word in `statusFor` (`othersPaused`). "Never again" can go the same way

## Steps
1. **A new code.** `'POST /v1/friends/code': { body: { player?: string }; reply: { friendCode: string } }`, access `adult`: for oneself or for a child of the own family (`whose` in `friends.ts`), limit 10 a day by family. The old code is dead at once. Friends and open requests stay: they do not depend on it.
   The notice `family` brings the new code to the phone of the child, which shows it with the next `GET /v1/me`. This is the only route for it: T-162 had planned a second one.
2. **Never again.** `014_no_thanks.sql`: `no_thanks(by_id, who_id UUID → players CASCADE, at BIGINT, PRIMARY KEY (by_id, who_id))`. It is written with the no: `DELETE /v1/friends/:id?never=1` and `POST /v1/approvals/:id { approve: false, never: true }`, there for the child. Only a grown-up may say it, for himself or for an own child: for a
   child a no is for today.
3. **Nobody hears about it.** Whoever is meant asks as before and gets the same answers as before (`waitingParent`, `outgoing`), and the request rests until it goes after 90 days. The other side sees nothing: no entry, no notice, no question. So it is one more reason in `statusFor`, next to `othersPaused`, and not a refusal in `ask`.
4. **A way back.** `GET /v1/friends/never[?player=]`, access `adult`: names and figures, and `DELETE /v1/friends/never/:id[?player=]`. Asking somebody oneself, or accepting, takes it away as well: whoever says yes means yes.
5. **Screens.** On the phone of a grown-up, in *Friends of {name}* (T-062): *A new code* with one sentence (*"The old picture does not work any more. Friends stay friends."*), and after *End*, and after a no in *Questions* (T-063), a quiet second choice: *Never again*. No red, no list of bad people, no reason asked.
   Where a grown-up says no, one sentence helps against somebody who asks again and again: *"Give {name} a new code, then nobody finds {name} with the old one."*
6. **Documents.** DATA_MAP part E: who does not want to hear from whom, until it is taken back or one of the two leaves; in the export only of the family that said it. SAFETY_CONCEPT 3. SECURITY section 6.

## Easy to get wrong
- An answer, the number of asks or the day on which a request disappears must not tell that somebody has said never again. Play it with the test of the two places in `attacks.test.ts`
- `needRoom` counts what a player has asked, also what nobody will ever answer: that is right, otherwise a sixth open request would tell it
- **One friendship opens the table of a Cheer-Off to both whole families** (`familiesMayMeet` in `friends.ts`; `parties.ts` asks it again after every notice `friend`). Somebody to whom a family has said never again must not come to its table through the friendship of a brother or a sister: the same answer as for a wrong code,
  and a table that is open at that moment loses that seat, as it does when somebody is paused (`test/live-line/tables.test.ts`)
- The friend code is in the export and in `GET /v1/me` of the player only. Never write an old one into a log or an event
- A code is guessed ten times an hour at most (`friend:<playerId>`): a new route must not count on the same key

## Done when
- [ ] The old code of a child answers like a code of nobody (same status, same body, counted the same), and the new one works at once
- [ ] Somebody who may never ask again gets the same answers as everybody else, in the test that plays at random, on both databases
- [ ] A child cannot say it, a grown-up of another family cannot see or change it, and the way back works
- [ ] After the deletion of either of the two no row is left; the export of the family that said it names it, the one of the other family does not
- [ ] Both screens have been looked at in both languages

**Seen from outside** (2026-12-30-a, 12:24 UTC): `level` of `PartyMember` in `packages/core/src/api.ts` is always 0 since 11:40 UTC (nobody at a table is told how far the others have come) and no page shows it. If T-061 has not taken it out, take it out here.
→ Taken out with T-061 (30 December, 13:00 UTC), on the server, in the type and in the tests. Nothing is left to do here.
