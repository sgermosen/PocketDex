---
id: T-276
title: Put the time right that an empty battery has lost
phase: 2
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 10:07
by: 2026-12-30-a
needs: [T-068]
files: [apps/mobile/src/state/game/store.ts, apps/mobile/src/state/game/queue.ts, apps/mobile/src/services/shared/clock.ts, apps/mobile/test/game-sync.test.ts]
verify: npx vitest run --project mobile game-sync game-players
parts: []
---

## Goal
The battery of a tablet was empty. It wakes up in the forest, without a network, and its clock is hours or days **behind**. A family walks and makes friends. At home the network is back, the clock is right again, and the server gets commands that seem to be older than what it knows already: after the first eight meetings it refuses the rest, and the friends disappear
from the phone. A clock that was **ahead** is repaired already (`noLaterThan` in `queue.ts`); this is its counterpart. Found by the review of the rules on 30 December, and moved here by the second pair of eyes of T-068.

## Read first
- `apps/mobile/src/state/game/store.ts`: `talk`, `greeted`, and where `noLaterThan` is called
- `apps/mobile/src/state/game/queue.ts`: `noLaterThan`
- `apps/mobile/src/services/shared/clock.ts` and `services/net/client.ts` around `correctClock`: every signed answer has the time in it

## Steps
1. The jump is known in the moment in which `clock.ts` corrects the time. Tell the game about it from there (`correctClock(ms)` with `ms > 0`), and not by comparing two times in `talk()`: when the phone slept between question and answer, half an hour would look like a wrong clock, and a walk of the evening would move into the quiet hours.
2. `CommandQueue.laterBy(ms)`: from the end backwards, every waiting command that was made since the clock fell behind moves later by `ms`. The place where it fell behind is where a command is older than the one before it. When there is no such place, all of them move, but none later than now.
3. Afterwards `rev = 0`, as after `noLaterThan`: revision 0 never fits, so the server answers with its own version.
4. Tests in `game-sync.test.ts`, next to those for a clock that is ahead (`phone.ahead` may be negative): fifteen meetings with a clock that is three days behind, and all fifteen friends are with the server afterwards. A phone that slept for half an hour between question and answer moves nothing. Commands from before the empty battery stay where they are.

## Easy to get wrong
- Several answers arrive at nearly the same time after a start (`GET /v1/me`, the live settings, the sync). The first one corrects the clock, so the correction must be counted once.
- `clock.wrongBy` stays on the phone. A start with a clock that was put right by hand must not move anything.

## Done when
- [ ] The three tests above are green, and each of them is red without the repair.
- [ ] `npm run check` is green.

## Where it stands
Not begun.
