---
id: T-276
title: Put the time right that an empty battery has lost
phase: 2
tier: sonnet
size: S
area: app
status: done
needs: [T-068]
files: [apps/mobile/src/state/game/store.ts, apps/mobile/src/state/game/soon.ts, apps/mobile/src/services/shared/clock.ts, apps/mobile/src/services/net/client.ts, apps/mobile/test/game-sync.test.ts, apps/mobile/test/clock.test.ts, apps/mobile/test/net-client.test.ts, apps/mobile/test/support/walk.ts, tools/test/wrong-clock.test.ts]
verify: npx vitest run --project mobile game-sync game-players clock net-client && npx vitest run --project tools wrong-clock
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

## Built in another way than the steps say, and why
Steps 1 to 3 move the walk afterwards. Played against the real `guard.ts` of the server, that brings **nobody** home from three days: whoever waits on the map belongs to one half hour (`purify.start` names its `window`), and the number and the dice of whoever comes along belong to the day (`newHundred` in `walking.ts`). Moved commands
arrive in time, but nobody stands there any more: 0 of 15 from the map, 0 of 29 from the way. Even one hour costs everybody from the map.

So the clock does not fall behind in the first place. The game tells it when something happened last (`notBefore`), and `clock.now()` never goes back behind that: the walk begins where the last one ended. That is earlier than the truth, but never earlier than what the server has heard, and never in its future. At home the clock is put
right, and nothing has to move. There is no `laterBy`.

## Done when
- [x] The three tests above are green, and each of them is red without the repair. (The phone that sleeps between question and answer has an empty battery behind it as well: alone it is green without any repair, because nothing moves.)
- [ ] `npm run check` is green. (For the lead. The parts of this task are: all types, biome on its files, `mobile` except four texts of the rules page that belong to somebody else, `server play`, `tools wrong-clock load`.)

## Where it stands
**Looked at by 2026-12-30-a, 10:32 UTC.** `npm run check` as a whole has not been run by the second pair of eyes, only its parts that touch these files. Fifteen meetings each, with the code of the app (network, clock, queue) against the real server and its database: `tools/test/wrong-clock.test.ts`, 18 cases. Friends, buttons, thread, metres and the whole player are the same on both sides afterwards. Four real mistakes found and repaired, each with a test that was red before:
- A clock that the phone **knew** to be behind, and that somebody put right by hand on the way: the difference was added twice, the game ran days ahead, and everybody met afterwards was lost. The same happens when Android puts itself right after our first answer.
- Three requests at once with a wrong clock: only the first was signed again, the others ended with "the clock of this device is wrong" (`services/net/client.ts`).
- An hour of sleep between question and answer looked like a clock that is an hour ahead, and the phone remembered that. Now such an answer is recognised.
- The app closed right after the server had put a clock back, and opened without a network: the new `notBefore` believed the saved time of the future and stayed ahead. `clock.wasAhead` remembers it.

Also: whoever puts a clock right by hand does so not to the second, and that no longer throws the game ahead. Checked and fine: all years since 1970 lost, ten minutes, five hours, a journey over two time zones, the end of summer time.

**Built, 30 December, 10:19 UTC.** Biome, the types of the app and `game-sync`, `game-players`, `clock`, `command-queue` are green.
- `services/shared/clock.ts`: `notBefore(time)`, and `clock.behind` next to `clock.wrongBy`, so that the hours between two starts of the app count. As soon as the phone itself says a later time than the last command, its own clock counts again: Android puts itself right before our first answer arrives, and then nobody calls `correctClock`.
- `state/game/store.ts`: `keepTime` after every command and when a saved game is opened. For a guest it says 0: guests play by the clock of the phone.
- `state/game/soon.ts`: found by the test. After the clock had jumped forward, "send at once" waited for the old timer, up to five minutes.
- The pretend server of the tests knows the time and the speed limit of `guard.ts` now, and its phone uses the real `createClock`.

**What stays as it is:** (1) A tablet without network whose clock somebody put forward and back again by hand plays on in the later time until the first answer of the server. (2) After an empty battery the hour is the one of the last walk, so the globe may sleep at noon. Setting the clock of the tablet ends that at once. (3) A clock that
was **ahead**: `noLaterThan` still moves the walk back, and most friends are lost there. Measured and described in T-285, together with (1). (4) A clock that the phone knew to be some hours behind, and that is put right by hand **while the app is closed** and without a network: nothing tells that from hours that have passed, so the game runs ahead until the first answer.

**Look here first:** `tools/test/wrong-clock.test.ts`, then the block *a walk without network* in `test/game-sync.test.ts`.
