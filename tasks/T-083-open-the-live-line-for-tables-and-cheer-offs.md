---
id: T-083
title: Open the live line with tables, picture messages and Family Cheer-Offs that run on the server
phase: 1
tier: opus
size: L
area: server
status: done
needs: []
files: [apps/server/src/routes/line.ts (new), apps/server/src/services/lines.ts (new), apps/server/src/services/line.ts (new), apps/server/src/services/line-messages.ts (new), apps/server/src/services/parties.ts (new), apps/server/src/services/party-table.ts (new), apps/server/src/services/cheer-offs.ts (new), apps/server/src/services/notices.ts, apps/server/src/services/index.ts, apps/server/src/routes/index.ts, apps/server/src/http/errors.ts, apps/server/test/live-line/* (new), apps/server/README.md, docs/ARCHITECTURE.md]
verify: npx vitest run --project server live-line/
parts: [live//v1/ws]
---

## Goal
One line between phone and server that stays open. Through it a phone hears at once that a gift, a question or a new state is there; up to four people sit down at one table; and their Cheer-Off runs on the server, at the
same moment for everybody. Without the line nothing is lost, everything only arrives with the next sync. The screen is T-052.

## Read first
- `tasks/T-052-*.md`: the table **"The line as the server speaks it". It is the contract: build exactly that.** This page only decides what the table leaves open
- `ClientMessage`, `ServerMessage`, `PartyMember` in `packages/core/src/api.ts`. The other end: `apps/mobile/src/services/realtime/client.ts` (signs in, pings, comes back) and `apps/mobile/src/state/party/store.ts` (what every message does there)
- `apps/server/src/services/sessions.ts` (`authenticate`), `services/notices.ts`, `test/live.test.ts` ("reaches the other processes": two apps on one database). `packages/core/src/match.ts`. `tasks/T-055-*.md`, step 4

## What is there already
- `@fastify/websocket` 11 and `ws` are installed and unused. `await app.register(websocket, { options: { maxPayload: 4_096 }, errorHandler, preClose })` first, then `app.get('/v1/ws', { websocket: true }, (socket, request) => ...)`; an `Area` may be async. This route does not go
  through `router`. The hooks of `app.ts` (limit per network, foreign websites) run before the line opens, a GET without an upgrade gets 404 by itself
- `services.sessions.authenticate({ method: 'GET', path: '/v1/ws', bodyHash: '', token, timestamp, nonce, signature })` → `{ session }` with `id, playerId, familyId, role, suspended`; throws `session`, `clock`, `signature`, `replay`. It lets paused players through
- The phone pings every 25 s, gives up after 60 s of silence, comes back after 1 to 30 s, for ever, also after a refusal, and sends up to 20 waiting messages at once after `ready`
- `notices.on(listener)`: `{ topic, players?, family? }` (neither = everybody) or `{ ended: { session?, player?, family? } }`. `Notices.start()` passes no `onResume` to `db.listen`: what was sent while that connection was down is lost without a word. `LiveStore.start` shows how to use it
- `players.read(db, id)`, `players.lock`, `give`, `save(tell)`. `sys.match { stage }` never refuses: the own open stage is won, anything else is thanked with a few buttons, at most five times a day. `newCode(4)`, `cleanCode`, `newSeed()`, `attempts.guess`, `limiter.take`
- `createMatch(setup, content)`, `playMatch(match, action)` → null when it is not allowed, `autoAction(match, lane)`, `currentStage(state, content)`, `peekStage(state, realm, stage)`, `matchOpen(state, stage, progress)`, `goalMet(stage, progress, i)`, `matchFlag(stage)`. Stages are in
  `content.realms[].stages`. Every lane plays for itself, nobody has a turn
- `infra/caddy/Caddyfile` sends all lines to the first healthy server, because a table lives in the memory of one process

## Steps
1. **`familySetup` and `leaveLane`** are step 4 of T-055. Not there yet and T-055 is free? Build this one step of it exactly as it is written there, with its tests, and note it in T-055. If somebody works on T-055, start with 2 to 4.
2. **`Lines`** (`services/lines.ts`): everything about open lines, nothing about tables. Codes of errors come from `http/errors.ts` (export `toHttpError`), as `{ t: 'error', code, message }`.
   - Opening: 120 a minute per network. The first message has to be `auth`, within ten seconds. Refused or paused (`suspended`): `error`, then close 1008. Accepted: `ready`, then where this player sits (`party` ... or `party.closed`, always one of them: after a restart of the server
     the phone still believes in its table), then `notify state`: something may have come while the line was closed, and nobody else tells
   - Messages: `z.discriminatedUnion('t', ...)` of strict objects, every text and list with a maximum, `refusePlaces` as for a body. Unreadable: `error invalid`, the line stays open. One after the other for each line. More than 40 in ten seconds: `slowDown` and thrown away; more than 400: close
   - One line per session, a new one replaces the old one (close 1000). Several phones of one player each have their own
   - `tick()`: a timer calls it every second (`unref`), it compares only with `base.clock.now()`, so tests move the clock and call it themselves. It ends lines that were silent for 75 s and lines without `auth`, and closes (1001) a line that has sat **at no table for ten minutes**: the phone is
     back within two seconds, and then in the same process as everybody else. Otherwise a family stays split after the front door has changed servers for a moment
   - Notices: a topic goes to the lines of these players, of this family or of all; `live` spread over 30 s, or all phones ask in the same second. `ended`: `error session`, close 1008, and the seat is free at once. Give `Notices` an `onGap(listener)` that `onResume` calls: then ask once
     which open sessions still exist and are not paused, close the others, and `notify state` to all, spread over 30 s
   - `preClose`: close all with 1001, `terminate()` two seconds later. A phone in a tunnel never answers; `ws` would wait 30 s, and `main.ts` ends the process after 25
3. **`Parties`** (`services/parties.ts`), only in memory: `Table { code, seats, stage, match, lanes }`, `Seat { member, familyId, lines, lostAt, uids }`. `seats` in the order in which people sat down, **`seats[0]` is the host**, so nobody has to choose a new one. A player has one seat, all own phones share it.
   - **One queue per table:** whatever changes a table runs through it, one after the other, because many steps ask the database in the middle. Never wait for a second table inside
   - `party.create`: 30 in ten minutes per player; who sits already hears that table again. `party.join`: `cleanCode`, inside `attempts.guess` with `table:<playerId>` 20 and `table:net:<network>` 200 in ten minutes. Unknown → `code`, five people → `full`, may not sit here → `forbidden`; `code`
     and `forbidden` both count as wrong guesses. Who sits somewhere else leaves there, but only when the new table has said yes
   - **Who may sit together: every two families at the table are the same or know each other**, `services.familiesMayMeet(familyA, familyB)`, not only everybody with the host. The privacy notice promises "a family that you accepted as friends", not the friends of friends; and every change of
     host is safe. T-080 fills this field; until then its default is `async (a, b) => a === b` (whoever comes first adds it to `Services`). After the notice `friend` about somebody at a table: ask again in the order of the seats, who does not fit any more hears `party.closed`
   - A seat without a line waits three minutes; `party.leave`, a logout and `ended` free it at once. `emote`: `z.enum(EMOTES)`, to all, the sender too; more than ten in ten seconds vanish in silence
4. **Cheer-Off.** Host only: `coop.open`, `coop.begin` (others: `forbidden`). While a match runs, `coop.open`, `coop.ready` and `coop.begin` answer `notReady`.
   - `coop.open`: no such stage or no `match` in it → `notFound`. With the host's state read fresh: it is the `currentStage` and `matchOpen`, or its goal of the kind `match` is met already; otherwise `notReady`. Everybody is "not ready" again
   - `coop.ready`: one to `BALANCE.creature.teamSize` different own friends → otherwise `invalid`; `[]` = not ready. It stays while a line is lost
   - `coop.begin`: at least two are ready, and everybody **with a line** is; otherwise `notReady`. A seat without a line that was not ready gets no lane and stops nobody. Read all states fresh, `familySetup` in the order of the seats, `newSeed()`, `tries` = `state.flags[matchFlag(stage)]` of the host.
     Somebody has given away a friend meanwhile (it throws): that seat is not ready any more, `coop.room`, `notReady` to the host. Then `coop.start` to each phone with its own `lane`
   - `coop.act`: the server writes the lane of the sender into the action. `playMatch` says null, no lane, no match: `error notReady`, only to the sender. Otherwise `coop.update` to all
   - Whoever sits down meanwhile hears only `party` and plays the next one. Whoever leaves: `leaveLane`, `coop.update`
   - **Nobody holds the others up:** only one lane is not `out`, it has done nothing for 60 s, and somebody else who played still sits there: the server plays for it with `autoAction`, one move every two seconds, until it moves by itself. Nobody is thrown out, no clock is shown
   - End: `coop.update` with the event `end`, `coop.end`, no stage, nobody ready. Won: one transaction, `players.lock` for all with a lane who still sit there, `sys.match`, `save(tell)`. The database is away: again with every `tick`, for a minute. Lost: nothing is written, it counts as no try
5. **Tests** in `test/live-line/` with a real port (`await world.app.listen({ port: 0, host: '127.0.0.1' })`, `inject` cannot open lines) and a small class around the client of `ws`. An open Cheer-Off: change `row.state` of `players.lockOne` to stage `ch-04` with its first goal met, set `row.changed`, `save`.
   - sign-in: wrong signature, old time, a nonce twice, paused, logged out meanwhile, nothing for ten seconds, a second line of the same session; messages: broken, too long, unknown, one with a position in it, 401 of them at once
   - tables: five people; a stranger; a family that knows only one of two; a friendship that ends at the table; the host goes; three minutes in a tunnel; two phones of one player; a hundred wrong codes; two people join the last chair at the same moment
   - Cheer-Offs with `autoAction` on two and on four lines: won (host: the goal is met, the others: thanked, each exactly once, also when the first try to save fails), lost, somebody leaves, somebody comes back in the middle and gets the match as it is, a lane that sleeps
   - two processes on one database: a gift in one is heard in the other; `onGap`; closing the app with a client that never answers takes less than five seconds
   - **names:** a Brumigo "Zebra123" and a family "Quagga456" are in no message that the other family hears (release checklist 6.2)
6. **Documents:** ARCHITECTURE section 6 says "Rooms are pinned by family id": all lines go to the first healthy server. A chapter "The open line" in `apps/server/README.md`: how another area tells phones something, how a test opens a line. Compare the table in T-052 with your code and correct it there.

## Easy to get wrong
- No message says how long something takes, who is missing or who waits. A Cheer-Off starts when the host says so
- Nothing of it in the log except how many lines and tables there are: no code, no name, no message
- After every `await` the table may have changed: that is what its queue is for. A handler that throws must not stop the queue
- A notice may arrive in the middle of the transaction that sent it (embedded database). Answer it later, never ask the database inside the listener itself
- `lanes[].name` is a name of the word lists, `team[].name` the species. `creature.nickname` never goes into a setup
- Limits go through `services.limiter`, so that `RATE_LIMIT_SCALE` counts here as well

## Done when
- [x] Two real phones or two browser windows of `npm run dev` find each other, once `coop` (T-052) is there; until then the tests play it
- [x] A phone that comes back in every phase (no table, table, open Cheer-Off, match, after the end) hears the truth within one second
- [x] A second agent has read the queue, the booking of a win and `familiesMayMeet`
- [x] The table in T-052 and the code say the same; `npm run status -- --details` no longer names `/v1/ws`; `npm run check` is green

## Where it stands
**Works, all six steps:** `routes/line.ts`; in `services/`: `line.ts` (one line), `lines.ts` (all lines), `line-messages.ts` (what a phone may say), `party-table.ts`, `parties.ts` (tables), `cheer-offs.ts` (the match and writing down a
win); `notices.onGap`; the chapter "The open line" in `apps/server/README.md`; ARCHITECTURE section 6; the table in T-052.
- `familySetup` and `leaveLane` (T-055) and `familiesMayMeet` (T-080) were there already and are used as they are.
- The 67 tests in `test/live-line/` and all others of the server are green (30 December). About fifty mistakes were made on purpose; three are not noticed: `uids = []` at the end of a match and `win.busy` have a second guard behind
  them, and `sits` in the list of winners only matters in the instant in which somebody changes tables. `live-line/` is green in memory and on a real PostgreSQL 16. `storm.test.ts` lets nine phones press whatever they like while a friendship comes and goes: `ROUNDS=1000 SEED=7 npx vitest run --project server live-line/storm`.
- The real client of the app (`createRealtime` and `createParty`) was tried by hand against this server: two phones, one of them in a tunnel, won together.

**The whole check:** Every part of it was run at 03:00 UTC on 30 December (types, 3,787 unit tests (without the two factories and the console; all of them, 4,431, ran on GitHub at 03:04), recipes, content, privacy, licences, backlog). Two things were red, both in unfinished tasks of others: `server/family-jar` (T-082) and the format of an album file (T-040). Two windows with the real screen are played by `e2e/coop.spec.ts` of T-052.

**Looked at by 2026-12-30-a**, somebody who did not build it. Four mistakes were found, each with a test in `attacks.test.ts` that failed before:
- **A stranger could stay at a table.** A child is taken out of its family, and its friendship was the only one between that family and another one. If somebody of the family was sitting down in that very
  moment, nobody asked again, and the two families sat together. `Table.arriving` now names the family on its way, and `askAgain` counts it like one that sits.
- **An empty chair for ever.** Two phones of one player that ran between two tables could leave a second chair with nobody in it, and the phone believed that it sat nowhere. Now every turn of a table begins with
  `clear`: whoever does not sit here according to `tableOf` has no chair here.
- **A Cheer-Off on the wrong screen.** Whoever went over to another table while the Cheer-Off began still heard `coop.start` of the old one. `tellPlaying` asks `sits` now.
- **Two sleepers held up the others.** The server only helped the *last* lane. If somebody's friends rested and two others had put their phones away, this child waited for ever. Now it helps as soon as somebody
  waits and nobody has moved for a minute in any lane; the lane that has done least comes first.

And two small ones: a notice could arrive between `ready` and `party` (now `Line.seated`), and on a slow machine the real timer looked at the clock in the middle of a test (`startLineWorld` switches it off, one
test proves that it runs). `storm.test.ts` got a second phone of one player and a database that answers slowly.
- **Tried, and it held:** forged, old and repeated `auth`; `coop.begin` and moves twice from two phones; friends and codes that belong to others; a win while the process stops. Only read, not tried:
  somebody who sends pings of the protocol and never reads the answers is cut off by `ws` after 60. `book`, `isBooked` and `familiesMayMeet` were read line by line: nothing to change. No message takes the id of another player, so there is none to guess.
- A dozen storms of 400 to 2,000 waves in memory and 500 waves on PostgreSQL 16 told the same story everywhere. All 849 tests of the server ran in one go: only tests of this folder failed, because of the real timer; since
  then the folder is green, also with eight busy loops beside it.

**Not in the list of files above:** `docs/legal/DATA_MAP.md`, part E, belongs to T-080 and still says that playing on several phones is not built. Its row says "One Cheer-Off ... until it ends"; true is: a table is in memory until the last
one has left it, at most three minutes after the last phone lost its line. New there: counters of wrong table codes (`attempts`, key `table:<player>` and `table:net:<shortened network>`, ten minutes).

**Decided**
- **A friendship is a matter of families.** The notice `friend` names two players, who may be at home while their children sit at the table. So the server looks up their families and asks again at every table where one of them sits. The
  notice `family` does the same: a member who leaves takes the friendships along.
- **`coop.update` and `coop.end` go only to those who have a lane.** Whoever sat down meanwhile would otherwise see "They are not tired yet" for a match that they never saw.
- **`coop.begin` asks once more whether the stage is open for the host.** The host may be another one by now, and `tries` are the ones of the current host.
- **Whoever leaves in the middle and comes back** gets no thanks and no lane: otherwise one could rest at home and still win.
- **Exactly once, also when the answer of the database gets lost after the commit:** the transaction notes its number, and the next try first asks `pg_xact_status`. No table is needed for that.
- **`ping` is answered at once,** also while another message of this phone still waits for the database. Otherwise the phone would believe after a minute that the line is dead.
- **The path of a refused upgrade:** the plugin logs the path for every route that is registered after it, so `lineRoutes` stays the last one in `AREAS`. And `routes/line.ts` hangs up itself after a refusal in `app.ts` (a foreign website): otherwise
  this connection stayed open for ever, and the process waited for it when it stopped. A test found that.
