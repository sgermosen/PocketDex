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
files: [apps/mobile/src/state/game/queue.ts, apps/mobile/src/state/game/store.ts, apps/mobile/src/services/shared/clock.ts, apps/server/src/services/sync.ts, apps/server/src/services/players.ts, apps/server/test/play/cheating.test.ts, packages/core/src/engine.ts, packages/core/src/rules/walking.ts, packages/core/src/rules/encounters.ts, packages/core/src/rules/calendar-roll.ts, packages/core/test/clock-ahead.test.ts, apps/mobile/src/fx/reactions.ts, apps/mobile/src/fx/useReactions.ts, tools/test/wrong-clock.test.ts, e2e/went-back.spec.ts]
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
- [x] Every line of the table brings 15 of 15 home, on the phone and on the server, or the journal says why one of them cannot
- [x] A clock put forward still brings no present twice, and no quiet hour ends earlier (`npx vitest run --project server cheating`)
- [ ] `npm run check` is green, and a second pair of eyes has attacked it

## Where it stands
Built on 30 December, waiting for the second pair of eyes. A fourth way won, with numbers in the journal page `2026-12-30-a` under "Decided, and why".

**What works.** Fifteen of fifteen friends come home from ten minutes to a week ahead, and so do fifteen more from the true evening two hours later, with the same buttons and thread on the phone and on the server.
- A command that the phone moves back brings `shownAt` along, what its clock had shown. `at` is the true time. In the rules `g.seen` is the first and `g.now` the second (`packages/core/src/engine.ts`): who stood there asks `g.seen`, everything that is counted or given once a day asks `g.now`. `guard.ts` was not touched
- `aheadBy()` of the clock says by how much it was wrong, `noLaterThan` moves by exactly that much and keeps the rhythm of the walk
- When somebody turns the clock forward several times, the last error is too large for the first friends. The queue remembers the last time that the server knows of (`after`), and shortens the longest pauses until nothing lies before it (`notTooEarly`)
- An outing remembers `aheadBy`, so that a walk that ended because the clock jumped ends on the server as well
- The numbers of those who come along only go forward (`newHundred` in `rules/walking.ts`): a day that was used early is used up
- Whoever cannot come home is named in a note (`wentBack` in the game store, `e2e/went-back.spec.ts`)

**What is left as it is, on purpose.** What a day has once does not come along, and neither do the guests of a festival when the clock was more than nine days ahead; the journal says why. With the clock more than nine days ahead nobody stands on the map.

**What is missing.** The whole `npm run check` and a second pair of eyes. Way 3, the time of the satellites, is not built: it needs a real phone, and nothing is left for it to repair.

**What to attack first.**
1. A command with an invented `shownAt` through the real server: is there anything in `packages/core/src/rules` that asks `g.seen` and gives something that a day has once? `grep -rn "g.seen" packages/core/src`
2. A clock that is turned forward several times with real pauses of hours between, longer than a wrong hour: `notTooEarly` takes the longest pause for the jump
3. Somebody stands next to the player at the moment of the correction, and the network is lost right after it: the phone may show the visitor for longer than the server knows it

**Seen from outside** (2026-12-29-a, T-053, 12:52 UTC): `npm run check` is red for everybody because of `tools/test/charter.test.ts`, *E13: one place in the app opens an encounter*. Since 12:32 UTC `claims` in `apps/mobile/src/state/game/queue.ts:90` says `'purify.start'`, too. It only reads what has been sent and opens
nothing, so the test can leave out `state/`, as `payments` does a few lines above it. `tools/test/wrong-clock.test.ts:660` still writes two files into a scratchpad.

**Done by the lead** (13:04 UTC): `claims` in `queue.ts` asks the core now whom a command meets (`claimsIn` in `packages/core/src/rules/encounters.ts`), because that is a rule. So only one file of the app says `'purify.start'` again, and `charter.test.ts` (*E13*) is green without leaving anything out. Still open: `tools/test/wrong-clock.test.ts` writes two files into a folder that only exists on one computer.
