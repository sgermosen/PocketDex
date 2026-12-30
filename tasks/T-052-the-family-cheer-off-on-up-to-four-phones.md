---
id: T-052
title: Build the family Cheer-Off on up to four phones
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-051, T-064, T-083]
files: [apps/mobile/src/features/match/index.ts (new), apps/mobile/src/features/match/coop/CoopScreen.tsx (new), apps/mobile/src/features/match/coop/Table.tsx (new), apps/mobile/src/features/match/coop/CodePictures.tsx (new), apps/mobile/src/features/match/coop/EmoteTray.tsx (new), apps/mobile/src/features/match/coop/room.ts (new), apps/mobile/src/features/match/coop/signs.ts (new), apps/mobile/src/features/match/coop/use-line.ts (new), apps/mobile/src/features/match/coop/use-match.ts (new), apps/mobile/src/features/match/coop/behind.ts (new), apps/mobile/src/features/match/coop/people.ts (new), apps/mobile/src/features/match/coop/refusal.ts (new), apps/mobile/src/features/match/coop/Door.tsx (new), apps/mobile/src/features/match/coop/TablePage.tsx (new), apps/mobile/src/features/match/coop/MyTeam.tsx (new), apps/mobile/src/features/match/coop/Play.tsx (new), apps/mobile/src/features/match/coop/Others.tsx (new), apps/mobile/src/features/match/coop/Bubble.tsx (new), apps/mobile/src/features/match/coop/End.tsx (new), apps/mobile/src/state/party/store.ts, apps/mobile/src/services/realtime/client.ts, packages/i18n/src/en/together.ts, packages/i18n/src/es/together.ts, apps/mobile/test/features/coop.test.ts (new), apps/mobile/test/party.test.ts, apps/mobile/test/realtime.test.ts, e2e/coop.spec.ts (new)]
verify: npx vitest run --project mobile features/coop party realtime && npm run e2e -- coop
parts: [screens/coop, texts/together]
---

## Goal
A family cheers at the same moment, everybody on the own phone, at one table. Nobody waits for a turn, nobody holds the others up, nobody is thrown out. A phone that falls asleep in a pocket finds its chair again.

## Read first
- `apps/mobile/src/contracts/state.ts`: `PartyStore`; `src/state/party/store.ts`; `src/services/realtime/client.ts`; `ClientMessage`, `ServerMessage`, `PartyMember` in `packages/core/src/api.ts`
- The folder `features/match` from T-051: `TeamTable`, `CheerTable`, `ClosingRing`, `PaperFan`, `beats.ts`, `use-show.ts`. `coop` lives in the same folder, because features never import each other
- `docs/UX_BLUEPRINT.md` section 9 (`coop`), `docs/GAME_DESIGN.md` sections 10 and 11

## What is there already
- `useParty`: `code`, `problem`, `members[{ playerId, nickname, avatar, level, host }]`, `emotes[{ from, id, at }]`, `coop: null | { stage, ready, lane, match, events, result }` and `create() join(code) leave() emote(id)
  openCoop(stage) ready(uids) begin() act(action) closeCoop()`. `ready` are player ids. `closeCoop` only forgets on this phone. The own lane is found by the player, also after a tunnel
- `services.realtime.state()` is `'open' | 'connecting' | 'closed'`, no store: look once a second. The line opens when a signed-in phone is in front, closes in the background and comes back by itself
- `useGame.getState().syncNow()` sends what waits. After `notify state` the new player simply replaces the old one: no game events, no confetti, no flying rewards
- `useAwake(on)` from T-025 (missing: `services.device.keepAwake(on)`, off in the cleanup); `problemText(t, error)` and `inRealTime` from T-064; `common.emote.<id>` from T-054; `suggestTeam` from T-055
- **The line as the server speaks it** (T-083 builds it; if something there is different, the code of the server counts, and you correct this table):

  | The phone sends | Everybody at the table hears |
  |---|---|
  | `auth`, signed, as the first message | Only this phone: `ready`, then always where it sits: `party` or `party.closed`, with an open Cheer-Off also `coop.room`, or `coop.start` with the match as it is now. Then `notify state`. Refused: `error`, and the line closes |
  | `party.create` | `party {code, members}`, the host is the first one. The code has four signs of `apps/server/src/lib/codes.ts`. Whoever sits at a table already hears that one again |
  | `party.join {code}` | `party`, the new one also `coop.room` (while a match runs it hears nothing about it and waits for the next one). Who sat at another table first hears `party.closed`. Or only the sender `error`: `code` (nobody knows it), `forbidden` (somebody at the table is neither family nor an approved friend, not only the host), `full`, `slowDown`; then the old table stays |
  | `party.leave`, or three minutes without a line | `party` with the others, `party.closed` for all phones of whoever left. If it was the host, the one who sits there longest is host now. In a match its lane is `out` and nobody has it harder (`leaveLane`) |
  | `emote {id}` | `emote {from, id}`, the sender too. More than ten in ten seconds vanish without a word |
  | `coop.open {stage}`, host only | `coop.room {stage, ready: []}`. Or `error`: `forbidden`, `notFound` (no Cheer-Off there), `notReady` (not open for the host) |
  | `coop.ready {uids}`, one to three own friends; `[]` = not ready | `coop.room {stage, ready}`. It also comes when a guest who was ready leaves. When the host leaves, nothing is open any more: the phones know it from the new host in `party`. Or `error invalid` |
  | `coop.begin`, host only | `coop.start {stage, match, lane}`, each phone its own lane. Two have to be ready, and everybody who has a line: otherwise `error notReady`. Who is in a tunnel and was not ready has no lane and hears only `party` when it comes back. If a friend has moved out meanwhile, a new `coop.room` shows who has to choose again. A new host opens a stage of its own first |
  | `coop.act {action}` | `coop.update {match, events}`, everybody with a lane. The server sets `action.lane`. A move that is not possible (any more): `error notReady`, only the sender. If somebody's friends rest already and nobody has moved for a minute in any lane that can still cheer, the server plays for those lanes, one move every two seconds: the same `coop.update` |
  | | At the end `coop.update` with the event `end`, then `coop.end {stage, won}`, both for everybody with a lane. Won: `sys.match` for all of them who still sit there, then `notify state`. Then nothing is open and nobody is ready |

  A table belongs to a **player**, not to a phone: a second phone of the same player hears the same and sits on the same chair. A logout frees the chair at once. The line closes by itself after ten minutes without a table
  (code 1001), and the phone is back within two seconds: show nothing. Everything that somebody sends without sitting anywhere is `error notReady`, only `party.leave` gets `party.closed`.

## Steps
1. **Three small repairs**, each with a test. In `store.ts`: `coop.room` and `coop.start` set `problem: null` (the contract says "null again after the next success"); the message `ready` (a new line) sets `coop: null`, because the server tells
   the situation again and a match may have ended in the meantime. In `client.ts`: `send` keeps nothing while `deps.session()` is null: today the message of a guest waits and leaves after a later sign-in.
2. **`room.ts`** (pure): `phaseOf(session, party, showOver)` → `guest` (`status` guest, or `problem` `expired` or `suspended`) · `door` (no `code`) · `table` (no `match`) · `play` · `end`. `cheerOffsFor(player, content, wished?)` → stages with a `match`: the own open one
   (`matchOpen`), then `params.stage`, then those that were won before, newest first. `split(events, lane)` → `{ show, aside }`, see step 7. `thanksOf(before, now, stage)` → `stage` (it is cleared now), `step` (only its `match` goal),
   `helped` (more buttons, `stats.together` went up) or null.
3. **Guest:** the table with four empty chairs and an envelope. *"Everybody needs a phone, and the phones need to know each other. A grown-up can do that."* → `nav.push('account', { step: 'register' })`, and *Cheer alone* → `match`, if one is open. An expired
   or paused session: `problemText(t, 'session')` or `'suspended'` and `step: 'login'`.
4. **Door:** two big toys, *Lay the table* (`create`) and *I know the four pictures*. **`signs.ts`**: every sign has one picture for ever: B balloon, C candle, D dice, F fireworks, G glasses, H hat, J jar, K lantern-key, M moon, N snowman, P paw,
   Q mug, R rocket, S sun, T camera, V envelope, W watch, X parcel, Y ice-pop, Z pumpkin, 2 umbrella, 3 strawberry, 4 cloud, 5 drop, 6 apple-slice, 7 crown, 8 popcorn, 9 sofa (all are names of `IconName`). Words: `together.sign.<sign>`.
   The pad shows all 28 with the letter below, four slots on top. The fourth picture sends the code, there is no text field: children never type. A wrong code: `together.problem.<problem>`, the slots empty themselves.
5. **Table** from above, chairs around it: `KeeperMedallion` without `level`, name, a lantern for the host, `sign-check` for who is ready, free chairs stay friendly and empty. In the middle the four pictures with letters and a `Speaker` that
   says them. The host chooses in a `Swiper` (the first one is opened at once with `openCoop`), everybody sees whose guests come. Below, `TeamTable` for the own three. **Ready**: `await syncNow()`, then `ready(uids)`; a change of the team or a
   second touch: `ready([])`. **Start** only for the host, when at least two sit there and all are ready; the others read *"{name} says when it starts"*. `coop` is null: *"{name} chooses the guests"*. Host without any Cheer-Off: *"Whoever has a Cheer-Off open lays the table."*
6. **Play:** `CheerTable` of T-051 with `coop.match` and `coop.lane`; a finished move goes to `act({ lane, do, timing })`. The toys sleep until an update brings the own lane back, at most four seconds. Take updates with `useParty.subscribe`, not from a
   render: the store keeps only the events of the last one. On the stage: the own active friend first (`ownActive: 0`), then the active friends of the others, who watch from the cushions.
7. **The others cheer at the same time.** `show` = events of the own lane and what concerns all (`rest` of a guest, `foe.next`, `end`): they go through `use-show.ts`. `aside` = what happens in other lanes: it never stops the own ring or toys. The
   medallion hops, its friend gets the cue `clip` happy, `cheer-soft` at volume 0.4, the ribbon of the guest sinks. That ribbon only sinks while it is the same guest (`match.foe`), so that an older beat cannot fill it again. More than four seconds
   behind: throw the rest away and show `viewOf(newest)`. If somebody else has moved the guest while a ring is closing, the ring opens and fades, without a grade, and nothing is sent.
8. **Own team is resting** (`phase: 'out'`), the others go on: *"Your friends take a break. Cheer the others on!"* and the picture messages take the place of the toys.
9. **`use-line.ts`:** `open`, `looking` (two seconds without a line: ring and toys stop, *"Wick is looking for the line"*, the last picture stays, also half a second after it is open again), `away` (ten seconds: *"The postman is asleep. The others go on,
   and you can come back."*, one button home). Before a table is there: *"This needs a connection. Alone it works without one."* The phone stays bright (`useAwake`) while there is a table.
10. **End:** all medallions and *"Everybody is sitting and smiling"*. When the new player has arrived: `thanksOf`: `Rewards` of the stage, *"{name} is waiting for you on the next walk"*, or *"Thank you for helping"* with the buttons. Big: **Done** = `closeCoop()`,
    `leave()`, `nav.back()`. Small: *One more together* = `closeCoop()`, the host opens the next. Lost: *"They are not tired yet"*, the friend whom `suggestTeam` misses, the host can lay it again. If the match has ended while the phone was away: this card too.
11. **`EmoteTray`:** one button `emote-heart`, twelve pictures (`EMOTES`). After one was sent it rests for 1.5 s. They float up from the chair of the sender for six seconds, sound `emote-<id>`, never over the toys. Your own comes back from the server.
12. **Leaving:** `useLeaveGuard` while there is a `code`: *"Leave the table? The others go on."* After a yes `closeCoop()` and `leave()`. Never in the cleanup of an effect: a covered screen sleeps (`Activity` in `nav/Layer.tsx`) and its effects end, although nobody left.
13. Tests: `room`, `signs` (28, no picture twice, exactly the alphabet), a ring that vanishes. `e2e/coop.spec.ts`: a grown-up at `ch-04` (`makeFriends`, `goToStage` with `ready`, **then** `signUp`) and a child (`makeFriends`, `pair`) find each other by touching the four pictures and
    win with big buttons; the stage is cleared for one, the other is thanked; the child closes the app in the middle (`reopen`), opens `coop` again and has no connection for five seconds; a wrong code; a stranger is
    refused. Pictures of every state; for four full chairs fill `g.stores.party.setState` on a phone with an account, so that the line is open.

## Easy to get wrong
- Names: other phones know a friend only by its species. Take the name from **this** phone's `content.speciesById`, not from `Fighter.name`, which is in the language of the server. Own nicknames only on the own phone, by uid
- Nobody is told that others wait for them, how long something takes, or who cheered most. No `level`, no list of points
- `error notReady` in a match is a hug that came too late. Say nothing. An unknown `problem`: `common.network.problem`
- The rules run on the server. Never call `playMatch` here "to be quicker": two truths would drift apart
- A family match counts as no try and does not make the guests softer next time. Do not promise it
- Walking (`useWorld.calm` is false) stops only the toys of this phone, with `stand-still`. The others go on
- After `adoptGuest` friends have new uids: read them after `signUp`, not before

## Done when
- [x] Two phones in the test find each other without a keyboard, win, and each gets what belongs to it
- [x] Reloading, a tunnel of five seconds and a leaving player end neither the match nor the good mood
- [x] Four players with long names fit on the small phone, in both languages, with the ring in reach of a thumb
- [x] Every state above has a picture that was looked at; `npm run check` is green

## Where it stands
**Works:** everything of the steps. The postcard of a Cheer-Off and the kitchen table lead here by themselves since `coop` is registered. Two real phones find each other by four pictures and win against the real server; a closed app, a tunnel and somebody who
gets up end nothing; a stranger and a wrong code are refused; four long names, the largest letters and the 3D picture have their own tests.

How it hangs together, in `features/match/coop/`:
- `CoopScreen.tsx` is the only one that knows which page is seen (`phaseOf` in `room.ts`). One Cheer-Off is a `Round`: it stays until somebody has read the last card, whatever the host has opened since
- `use-match.ts` listens to the store and shows the moves of the server; what it does with each of them is decided in `behind.ts`, which is pure and tested
- `Play.tsx` takes `PlayTable` and `Duo` of T-051 as they are. New there: `instead`, `moved` and `onRing` (a ring that opens again), and three waiting friends stay clear of the guest in `Duo`

**Different from the steps, and why:** the touched postcard comes before the own open stage; leaving an empty table has its own sentence; an end that nobody has seen has a card without a verdict (journal of 2026-12-30-a). On a low phone the twelve pictures lie over
the toys while they are open, and go away by themselves when a wind comes.

**Looked at by 2026-12-30-a:** played on four phones of the browser test at one table against the real server: one child drums on everything, one is in a hurry with the ring, one has big buttons, and the host has to go in the middle. All of it is in `e2e/coop.spec.ts` now.
Repaired. The tests are *a quick finger never undoes what it has just done*, *a line that loses words and takes its time* and *four phones at one table*, and one more in `party.test.ts` and in `cheer-offs.test.ts`:
- A knock at the door, the guests of the host and "We are ready" could get lost in a tunnel, and then nobody got any further. The door says it after six seconds, the host lays the guests again by itself, buttons wait four seconds at the most
- A slow server that needed more than half a second after a tunnel made "The Cheer-Off is over" out of a match that was running. `use-line.ts` waits for the sentence about the table now, not for a time
- When the host left before the start, the others were ready and read "{name} says when it starts" for ever. Now the guests go home with the host (`cheer-offs.ts` of the server, `store.ts`), and the new host chooses
- The second touch of a quick finger: it undid "We are ready", closed the twelve pictures, sent a friend away behind *Swap*, wrote a second picture on the pad, and "Done" took the last card away from a child that drummed on. `FirstMoments`, `useTray`, `TWICE_MS` and `DRUMS_MS` hold that
- An old refusal ("Nobody has these pictures") was said again to somebody who then laid a table. Friends that were changed while "We are ready" was on its way stay the changed ones (this one has no test of its own)
- Lovelier: the door shows the table with four empty plates, and *I know the four pictures* shows four pictures and no dice; the small loudspeaker stands beside the last letter and no longer on the edge of the wood; three faces move together on a small phone where the Spanish plate touched them

**Checked on the last code of this task (5efe8ca, 08:43 UTC):** all 12 tests of `coop.spec.ts`, in two runs; the unit tests of the task and of the live line; of `everybody` the left hand, the quick finger, ears only, without colours and the folded phone. Large letters and the calm switch
passed there before the last change of the door. `everybody` sees only the door without a line: the table and the match as five people are in `coop.spec.ts` alone. Calm that comes from the phone was not run to its end.

**Missing:** only a green `npm run check`, so the last box is open. No run of GitHub since 08:43 UTC was green as a whole. Each time it was something else, in files that this task never touched:
- 61d415e6: lint of `e2e/store/shoot.ts`, `console/rubbish.test.ts`, `tools/test/documents.test.ts`
- 30d394e3: only `documents.test.ts` (two documents, repaired since), 6151 tests passed
- 1a76ca84: format of `PairPhoneScreen.tsx`, `festival-print.test.ts`, `accounts/limits.test.ts`, `console/support-storm.test.ts`
- 3fdb727e: only `test/public.test.ts` and `console/support-storm.test.ts`, 6191 tests passed

**Ticked by the lead (09:25 UTC)** after `tasks/README.md`, point 4: in the last of these runs only two tests of the unfinished T-079 and T-085 were red, `test/public.test.ts` and `console/support-storm.test.ts`, and 6191 were green. The pictures of all pages were looked at once more.

**Known and kept:** a new host without any Cheer-Off reads "Whoever has a Cheer-Off open lays the table": the others have to get up for that, and they sit in the same room.
