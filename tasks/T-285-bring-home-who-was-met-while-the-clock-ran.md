---
id: T-285
title: Bring home who was met while the clock ran ahead
phase: 2
tier: opus
size: M
area: app
status: done
needs: [T-276]
files: [apps/mobile/src/state/game/queue.ts, apps/mobile/src/state/game/put-right.ts, apps/mobile/src/state/game/store.ts, apps/mobile/src/services/shared/clock.ts, apps/server/src/services/sync.ts, apps/server/src/services/players.ts, apps/server/test/play/cheating.test.ts, packages/core/src/engine.ts, packages/core/src/rules/walking.ts, packages/core/src/rules/encounters.ts, packages/core/src/rules/calendar-roll.ts, packages/core/test/clock-ahead.test.ts, apps/mobile/src/fx/reactions.ts, apps/mobile/src/fx/useReactions.ts, tools/test/wrong-clock.test.ts, e2e/went-back.spec.ts]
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
- [x] `npm run check` is green, and a second pair of eyes has attacked it

## Where it stands
Built on 30 December. A fourth way won, with numbers in the journal page `2026-12-30-a` under "Decided, and why".

**What works.** Fifteen of fifteen friends come home from ten minutes to a week ahead, and so do fifteen more from the true evening two hours later, with the same buttons and thread on the phone and on the server.
- A command that the phone moves back brings `shownAt` along, what its clock had shown. `at` is the true time. In the rules `g.seen` is the first and `g.now` the second (`packages/core/src/engine.ts`): who stood there asks `g.seen`, everything that is counted or given once a day asks `g.now`. `guard.ts` was not touched
- `aheadBy()` of the clock says by how much it was wrong, `noLaterThan` moves by exactly that much and keeps the rhythm of the walk
- When somebody turns the clock forward several times, the last error is too large for the first friends. The queue remembers the last time that the server knows of (`after`), and nothing is moved before it (`state/game/put-right.ts`)
- An outing remembers `aheadBy`, so that a walk that ended because the clock jumped ends on the server as well
- The numbers of those who come along only go forward (`newHundred` in `rules/walking.ts`): a day that was used early is used up
- Whoever cannot come home is named in a note (`wentBack` in the game store, `e2e/went-back.spec.ts`)

**What is left as it is, on purpose.** What a day has once does not come along, and neither do the guests of a festival when the clock was more than nine days ahead; the journal says why. With the clock more than nine days ahead nobody stands on the map.

**Looked at by 2026-12-30-a** (13:40 UTC, somebody who did not build it). Attacked with a child, a tablet and a rainy Sunday in `tools/test/wrong-clock.test.ts`: turned by three minutes to ten years, forward, back, in the middle of a meeting and of a Cheer-Off, with the garden, a gift and something bought, two tablets with different clocks, answers that get lost,
and dice that play half a day (`FAMILIES=3000` in front of the command plays three thousand; sixty are the rule). Every mistake that was found has a test. Repaired:
- A clock that is turned beside the game while the line is there cost all friends: `look()` in `store.ts` greets the server again after a jump
- A clock put right by hand hours later moved the walk into the quiet hours: `Ahead.isSure` in `clock.ts`, and whole days first in `put-right.ts`, which took the place of `notTooEarly`
- Several mistakes in one queue: each part of the walk finds its own
- A lost answer: what was sent keeps its time, also when the app is closed right then (`take` in `queue.ts`, `talk` in `store.ts`)
- The phone forgot whom it had met on the map, and thought its walk was still going on: `queue.claims`, and `withClockPutBack` in `rules/calendar-roll.ts`
- The server directly (`cheating.test.ts`): tomorrow without the mark or with a wrong one, the half hour of next year, strange numbers, a mark on a purchase, on a name and on commands of the server. Nothing gave way

**What is missing.** Way 3, the time of the satellites, is not built: it needs a real phone, and nothing is left for it to repair.

**The check.** GitHub, run 52762256478 with the last change of this task: types, lint, content, backlog, privacy and licences are green, and 7127 of 7128 tests. The only red one, `apps/mobile/test/ui/gestures.test.ts`, waits for a line about `stage/flat/FlatGlobe.tsx`, which belongs to the unfinished T-037.
