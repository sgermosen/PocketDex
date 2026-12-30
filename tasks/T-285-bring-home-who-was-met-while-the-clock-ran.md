---
id: T-285
title: Bring home who was met while the clock ran ahead
phase: 2
tier: opus
size: M
area: app
status: taken
since: 2026-12-30 11:24
by: 2026-12-30-a
needs: [T-276]
files: [apps/mobile/src/state/game/queue.ts, apps/mobile/src/state/game/store.ts, apps/mobile/src/services/shared/clock.ts, apps/server/src/services/guard.ts, tools/test/wrong-clock.test.ts]
verify: npx vitest run --project mobile game-sync clock command-queue && npx vitest run --project tools wrong-clock && npx vitest run --project server play
parts: []
---

## Goal
The clock of a tablet runs ahead, without a network: somebody has set the wrong hour, or a child wanted the presents of tomorrow. The family walks and makes friends. At home the server puts the clock right, and the phone moves the whole walk back (`noLaterThan`), because the server takes nothing from the future. But whoever waits on the
map belongs to one half hour, and whoever comes along to one day. So most of the new friends disappear in front of the child. The counterpart, a clock that is behind, is repaired (T-276).

Played on 30 December with the code of the app against the real server, fifteen meetings, every second one on the map:

| The clock was ahead by | Friends that came home |
|---|---|
| 5 or 10 minutes, inside of the same half hour | 15 of 15 |
| 30 minutes, 1 hour, 3 hours | 5 of 15 |
| 1 day, 3 days | 0 of 15 |
| 1 day for one meeting, then put back by hand without a network | 0 of 15 |

## Read first
- `tools/test/wrong-clock.test.ts`: the harness. A phone with the code of the app, the real server, a clock that can be bent. A new case is five lines
- `apps/mobile/src/services/shared/clock.ts`: `notBefore` and `correctClock`; `apps/mobile/src/state/game/store.ts`: `talk`; `queue.ts`: `noLaterThan`
- `apps/server/src/services/guard.ts`: `futureMs`, and that the time of a player never goes back
- `packages/core/src/rules/encounters.ts`, `meetWild`: a half hour and its short grace

## Steps
Choose one of two ways. Neither has been tried.
1. **Wait.** The phone moves nothing. It stays in its later time, as it does already after an empty battery, and sends only what is not in the future any more. After three hours everybody is there. The price: for so long the server does not know the walk, so gifts, trades and the family jar have to wait as well (`onServer` sends the whole queue first),
   and the globe goes to sleep too early. Bearable for hours, not for days.
2. **Believe.** The server takes a walk from the future when the phone has the seeds of that day, and the time of this player stands still until the truth has caught up. Nobody gains anything, because every day still comes once. The price: a change in `guard.ts`, which is the lock against cheating, and an answer to what happens to the walk of the true evening after it.

3. **Ask the satellites** (idea of the lead, 30 December 10:35 UTC, not tried). Whoever walks has a position, and a position that comes from satellites carries their time and not the time of the phone (Android says so for `Location.getTime()` of the GNSS provider; `expo-location` hands it on as `timestamp`; other sources may use the clock of the phone, and so may an iPhone).
   When several of them in a row agree with each other and differ from the clock of the phone by more than ten minutes, the clock of the game follows them before the first meeting, without any network. Then nothing has to be moved later. It repairs both directions, and T-276 stays as the net below it. Only the time is looked at, inside of the phone; it is not written down and not sent.
   The price: it has to be tried on a real phone (T-005), and the clock must not jump back and forth when two sources disagree

Decide with numbers from the harness, and write the reason into the journal.

## Done when
- [ ] Every line of the table brings 15 of 15 home, on the phone and on the server, or the journal says why one of them cannot
- [ ] A clock put forward still brings no present twice, and no quiet hour ends earlier (`npx vitest run --project server cheating`)
- [ ] `npm run check` is green, and a second pair of eyes has attacked it

## Where it stands
Not begun. Found by T-276.
