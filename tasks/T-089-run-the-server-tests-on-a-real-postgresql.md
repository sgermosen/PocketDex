---
id: T-089
title: Run the server tests on a real PostgreSQL after every push
phase: 1
tier: sonnet
size: S
area: server
status: done
needs: []
files: [.github/workflows/ci.yml, apps/server/test/db.test.ts, apps/server/test/shop/orders.test.ts, e2e/support/stand.mjs, apps/server/README.md, docs/ARCHITECTURE.md]
verify: npx vitest run --project server db shop/orders
parts: []
---

## Goal
Purchases, trades, gifts and answers of grown-ups are safe because two requests that come at the same moment wait for each other in the database. The database of our tests has only one connection: there nobody ever meets, and a forgotten lock stays green. T-080, T-081, T-082, T-084 and T-085 therefore ask everybody to
try it by hand once. By hand it will be forgotten. After this task every push proves it, so do it early: it is small and protects all five.

## Read first
- `.github/workflows/ci.yml`: the job `check`
- `infra/compose.test.yml`: the service `db`
- `apps/server/test/support/db.ts` (all of it), `apps/server/test/db.test.ts`, "Tests" in `apps/server/README.md`

## What is there already
- `testDb()`: with `TEST_DATABASE_URL` every test file makes a database `game_test_<random>` of its own, brings it up to date and removes it at the end. The user in the address must be allowed to create databases. Without the variable: the embedded database in memory
- `infra/compose.test.yml`, service `db`: the same image as in production (PostgreSQL 19), in memory, fast in place of safe, with a health check. User `postgres`, password `test`, `127.0.0.1:54319`. `up -d --wait db` starts only this one and builds nothing
- `db.kind` is `'postgres'` or `'embedded'`. `db.tx(work)` starts `work` again after a deadlock (`40P01`), at most four times in all. The test "tries again after a deadlock" throws this error by hand; no test has ever seen a real one
- `Families.lock` (`services/families.ts`) locks the family, `Players.lock` (`services/players.ts`) the players, both with `FOR UPDATE`. The test "holds when many orders arrive at once" orders everything for **one** person, so the lock of this person hides a missing lock of the family
- In `test/shop/support.ts`: `buyer(world)`, `order(phone, offerId, forPlayerId)`, `pass(world)` with `cents`. `world.kid(parent)`
- `.github/workflows/containers.yml` starts the same compose file with the finished server and plays one family. It does not run the tests

## Steps
1. **The job**, in `ci.yml` behind `check`. The first three steps are those of `check`, with the same version numbers:
   ```yaml
   # The other tests have a database with one connection. Only here two requests can really meet.
   database:
     name: Server tests on a real PostgreSQL
     runs-on: ubuntu-latest
     timeout-minutes: 20
     steps:
       # checkout, setup-node, npm ci: as in `check`
       - run: docker compose -f infra/compose.test.yml up -d --wait db
       - run: npx vitest run --project server --maxWorkers=2
         env:
           TEST_DATABASE_URL: postgres://postgres:test@127.0.0.1:54319/postgres
       - if: failure()
         run: docker compose -f infra/compose.test.yml logs --tail 200 db
   ```
   The version of PostgreSQL stands in the compose files and nowhere else. Do not use `services:` of GitHub: that would be one more place to keep up to date.
2. **Two tests that only a real one can pass**, in `db.test.ts`, in `describe.runIf(process.env.TEST_DATABASE_URL)('on a real PostgreSQL', …)`, with rows of their own in the table `things`. Start both transactions side by side in one `Promise.all`; one inside the other is refused by `db.tx` ("Use its handle"):
   - *lets two transactions be open at the same moment*: `db.kind` is `postgres`; the first `db.tx` goes on only after the second has begun, and the second only after the first has written. The embedded database would wait here for ever
   - *gets out of a real deadlock*: one transaction locks row 901 and then 902 (`SELECT … FOR UPDATE`), the other one 902 and then 901; a promise makes sure that both hold their first row before they ask for the second. Both come to an end, and together they needed more than two attempts. PostgreSQL notices after one second
3. **One test for the lock of the family**, in `orders.test.ts`, on both databases: a buyer and three children, `pass(world)` ordered for all four in one `Promise.all`. With a limit of 1000 cents exactly `Math.floor(1000 / offer.cents)` orders work, the others answer `monthlyCap`.
4. **README of the server**, "Tests": these two lines in place of the one with `user@localhost`, and one sentence: a test that is red only here has found two requests that meet.
   ```bash
   docker compose -f infra/compose.test.yml up -d --wait db
   TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:54319/postgres npx vitest run --project server --maxWorkers=2
   ```
   Without docker an installed PostgreSQL does it. Some cloud containers of agents bring version 16, switched off (`pg_lsclusters`, `pg_ctlcluster 16 main start`); over the network it wants a password for the role `postgres`. Nobody has tried yet whether our SQL runs on 16: write down the lines that worked, or what was missing.
5. **The browser tests must never meet a real database.** `e2e/support/stand.mjs` hands `process.env` to its server, and the server reads `.env`: with a `DATABASE_URL` in there, `npm run e2e` plays into somebody's game. Add `DATABASE_URL: ''` to the `env` of the server, with a comment. Empty means "not set" and wins over `.env` (`test/config.test.ts`).
6. **`docs/ARCHITECTURE.md`**, section 8, row `test`: the data are in memory, and in CI also in a real PostgreSQL.
7. **When something is red** that is green in memory, it is a mistake of the server and not of the test. A missing `ORDER BY` or a lock in the wrong order (family, then players by id, then everything else): repair it here. Anything larger: a new task with the name of the test, tier `opus` when money or trades are concerned.
   The job stays in `ci.yml`, red, until it is repaired. Never `skip`.

## Easy to get wrong
- With a mistake in the name of the variable the job runs on the embedded database and is green for nothing. So look into its log once: the two tests of step 2 must be there as *passed*, not as *skipped*
- `--maxWorkers=2` is on purpose: each file may open more than twenty connections, and PostgreSQL allows a hundred
- `npm test` in the job `check` stays as it is. In memory it is quick and works on every computer
- `describe.runIf` is right only for the two tests of step 2. A test about our own rules runs on both databases

## Done when
- [x] The job is green on the shared branch. The number of the run stands in your page of the journal, and its log shows the two tests of step 2 as passed
- [x] You have seen that it catches a forgotten lock. Take `FOR UPDATE` out of `Families.lock`: the test of step 3 must be red with `TEST_DATABASE_URL` and green without. Put it back, then the same with `Players.lock` and "is safe when the same queue arrives many times at once" (`test/play/sync.test.ts`). This was read from the code and not tried: if one of them stays green, find out why and
      write a test that turns red. Without a database on your computer: on a branch of your own, which you delete afterwards
- [x] `npm run check` is green, but for one test of T-037, which somebody else is building (see *Where it stands*)

**Seen from outside** (page 2026-12-29-a, 03:35 UTC, by the builder of T-078), red on a real PostgreSQL only:
- `apps/server/test/live-line/tables.test.ts:308` always (messages `emote` and `party` too many) and `:126` sometimes (close code `null` instead of 1008). It looks as if the tests do not wait for messages that arrive later there. T-083 is done, so repair it here
- `apps/server/test/accounts/leaving.test.ts:89` once: friends with the same time come in another order. Say an order in the query, or compare without one

## Where it stands
**Finished (13:59 UTC on 30 December). Works:**
- The job `database` in `ci.yml` runs on the shared branch, three to four minutes each time. 52741268273 was the first green run, **52755047218** (commit `019dda6`, 13:03 UTC, with everything of this task) is the fifteenth: 1,477 tests in 89 files, none skipped, among them the three "on a real PostgreSQL". The first one with every file of this task as it is now is 52761839967 (13:44 UTC): 1,494 tests in 90 files. Until then 21 of its runs were green and 7 red, each for a reason that stands below.
- `db.test.ts`: two transactions are open at the same moment, a real deadlock ends well, and whoever waits is counted. `orders.test.ts`: the month belongs to the family, also when four orders arrive at once. `tables.test.ts`: both places from below are repaired.
- The README of the server, `ARCHITECTURE.md` and `e2e/support/stand.mjs`. Tried with a server that stands beside a `.env` with a foreign `DATABASE_URL`: before it went there, with the empty one it does not. The same for `MAIL_PROVIDER`: before, a letter to an invented family knocked at the mail server of that file, now it lies in the folder of the tests.
- The whole game is played in twenty parts, as asked for below at 13:19 UTC. Worked out from the durations of run 52745828544: the longest part has 39 minutes of tests in place of 50, and 54 is the limit. More parts are not better: with 22 or 24 the borders fall elsewhere, and the longest has 44 or 46.
- The fast check of everybody no longer waits for a slow server of Ubuntu: run 52738517346 hung for 40 minutes in the download of ffmpeg, and all others behind it. It uses the shared step of the other page now (asked for below at 11:58 UTC), and after ten minutes it goes on without: then only the tests that listen are red.

**It has found a real one:** `console/support-storm` is red by luck since a whole family can be paused in it (T-088), in 1 of 18 runs on GitHub until 13:55 UTC (52749844364). Two transactions wait for each other in a circle, and `tx` begins one of them again, so nobody loses anything. It is the kind that T-222 repairs. How to bring it about without luck stands there, with the cure that was
tried: one word in `players.ts`. It is not repaired here, because T-106 and T-285 have that file. The job stays as it is until then: **whoever sees `expected 1 to be +0` in `support-storm` has not broken anything.** When the job is red, its log begins with who waited for whom.

**Red for a reason of its own**, each time in the half of something that somebody was just building: `adapters/atlas-*` (52740851338, the pools and ponds of the map; 52750607365, T-296), `play/cheating` (52742932881, T-285), `console/health` (52753711803 and, by luck, 52758102300, T-086), `console/pause` (52755609365, T-088), `accounts/leaving` (52763704224, T-298, repaired within minutes).

**17 tests would have turned red by luck** one day, when something behind an answer takes longer than usual. They were found by playing all server tests three times with changes outside of this folder, and are repaired. None of that was a mistake of the server: each test began before the news or the work of what came before had ended.
- *Behind a slow and moody network*, twice: each question to `pg` waits 0 to 8 ms, once in twenty times 40 to 120 ms (`Client.prototype.query`, in the order of each connection), each notice twice as long (`emit('notification')`). It found five: "comes with the next step of anybody" (`family-jar`), "keeps the chair for three minutes" and "notices a friendship
  that ends while somebody sits down" (`live-line/tables`), "reaches the phones spread over half a minute" (`live-line/processes`), "two children: the question to the grown-ups and their answers" (`trades/attacks`).
- *With all work behind the answers 120 ms late* (`Background.run`, and the letters in `Outbox.flush`), once: ten in `live-line`, two of them known from above, and one each in `trades/trades`, `console/door` and `console/team`. With only the news of the family late also "nobody finds out at what time the other child was there" (`trades/attacks`). That one is stricter now as well: what an action sets off
  in the background counts for its minute.
- What helps: `await world.settled()` before whatever compares or empties something, and for phones with an open line `quiet(world)` in `test/live-line/support.ts`.

**`npm run check`** (13:39 to 13:52 UTC): types, form, looks, content and backlog are green, and so is every test that this task has touched. Red is only what others are building:
- `apps/mobile/test/ui/gestures.test.ts`: `stage/flat/FlatGlobe.tsx` needs its line with the way without a gesture (T-037). It is the only red one of 7,133 on GitHub, too (52762256478)
- only in this container: three tests of `tools/test/parade.test.ts` read its kernel log (T-265 has the line that is missing), and two of `packages/content/test/live-check.test.ts` (T-086) need 6 and 9 seconds when the machine is full, where 5 are allowed. In a quiet minute all of that file is green

**Next step:** none here. T-222 was waiting for this task and repairs the circle.

**Decided, each with its reason:**
- *A line is broken on purpose only in memory, never in this folder*: about twelve people work here, and every few minutes a script pushes what lies there. A plugin of Vite changes the text of the file while the tests load it.
- *`untilOthersWait` counts everybody in `pg_locks` who waits, not in `pg_stat_activity`*, as it was suggested below. Tried on PostgreSQL 16 with four connections: the old question saw 1 of 2 and 2 of 3 who waited, the new one sees all. `pg_stat_activity` stands still inside of a transaction, so whoever connects after the first look is never seen.
- *The four orders wait at one door (`atOnce`), and not only in one `Promise.all`*, as step 3 says. Without the lock that test was red three times out of three in the whole file, but alone once in thirty: a cold pool needs longer to connect than the first order to finish. With the door it is red 15 times out of 15.
- *The job cannot be green for nothing*: in it the tests "on a real PostgreSQL" run in any case, and the first thing that they ask is which database this is. With a mistake in the name of the variable they would only be skipped.
- *The log names every test* (`--reporter=verbose`), because vitest hides the names on a machine for tests, and nobody could see whether these three were passed or skipped.
- *One run of the job at a time, and only the newest one waits*, like `check`: with a push every minute it would otherwise take all machines away from the others.
- *When the job is red, its log shows first who waited for whom*, and only then the last 200 lines: those held half a minute, nearly all of it checkpoints, and nothing of the circle in run 52749844364. It had to be brought about here once more to see its two sides.
- *The circle goes to T-222 and not into this task*, because two others have `players.ts` in their hands. T-222 is `opus` now: its step 2 makes the lock weaker that stands in front of every purchase, gift and trade.
- *Ten minutes for ffmpeg, not the twelve that were suggested*: all that comes after it needs up to seven, and the whole job has twenty.

**Seen that a forgotten lock is caught**, on PostgreSQL 16: `Families.lock` without `FOR UPDATE`: "belongs to the whole family" red 15 of 15 (four orders in place of two), green in memory. `Players.lock` without it: "is safe when the same queue arrives many times at once" red 12 of 12, green in memory.
The second try after a deadlock taken away: two tests of `db.test.ts` red. The repaired tests of the tables still find what they were written for: a phone that hears of a table before it knows where it sits, a present that jumps the queue, a line that stays open after the logout.

**Measured before the first change**, on PostgreSQL 16: `live-line/tables` and `accounts/leaving` twelve times, 3 of 12 red, always `tables.test.ts:308`. What the phone heard there was right (`ready, party, state, emote, gift, party`): the scene had not begun as the test believed.

**Done already, by the lead of the page 2026-12-29-a (10:25 UTC), of what is asked for below:** `ci.yml` plays the whole game in sixteen parts, eight at a time, and installs the browser without `--with-deps`; `e2e/support/stand.mjs` and `tools/dev.mjs` write the legal texts of the app before they look whether anything is new, and
`tools/legal-texts.mjs` leaves its file alone when no word has changed. `untilOthersWait` is repaired as well, `check` takes ffmpeg from the shared step (11:58 UTC), and the whole game has twenty parts (13:19 UTC).

**Seen from outside** (2026-12-30-a, 04:50 UTC), because `ci.yml` is yours: in run 52679300544 the line `npx playwright install --with-deps chromium` took **eleven minutes**, all of it waiting for system packages, and the tests began after thirteen. `look.yml` has played the same tests
without `--with-deps` since midnight, because the machine brings those packages. So both places in `ci.yml` can lose the two words; `assets.yml` and `release.yml` have lost them already.

**Seen from outside** (2026-12-29-a, lane "settings", 07:50 UTC), because `e2e/support/stand.mjs` is yours: the stand builds the app with the legal texts of the last `npm ci`. `apps/mobile/src/generated/legal.ts` is not in git, so whoever pulls a new `docs/legal`
goes on testing and looking at the old promises, and no test says so (that happened here for an hour and a half). Repair: `import { write } from '../../tools/legal-texts.mjs'` and `write()` before `const fresh = sources()`; and `write()` leaves the file alone when its words are the same,
otherwise its new time makes every run build the app again. `tools/dev.mjs` can do the same before it starts the app.

**Seen from outside** (2026-12-29-a, 09:19 UTC, by whoever attacks T-081): `untilOthersWait` in `apps/server/test/support/waiting.ts` counts only who waits for *this* transaction. Somebody who stands behind another waiter waits for the row, and with three people at once it says "Nobody waits".
The tests of T-081 go around it. Counting sessions with `wait_event_type = 'Lock'` in `pg_stat_activity` of this database would see them all.

**Seen from outside** (2026-12-30-a, 10:13 UTC), because `ci.yml` is yours: the complete run of 09:09 UTC (52718295866) has outgrown its twelve parts. Parts 2, 3, 8 and 11 were stopped after 54 minutes, and 39 tests were never played. Nine of the parts have 6.2 hours of tests in them, so all of it is about eight hours. Please make it sixteen parts, eight at a
time: `strategy: { fail-fast: false, max-parallel: 8, matrix: { part: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16] } }`, "of 16" in the name and `--shard=${{ matrix.part }}/16`. That is about 70 minutes for the whole game, and six machines stay free for the fast check and the looks of everybody (this takes the place of the
`max-parallel: 6` that I asked for in the journal at 09:37 UTC).

**Seen from outside** (2026-12-30-a, 11:58 UTC), because `ci.yml` is yours, and it stops both of us: the fast check of commit `bd615aa` (run 52738517346) stood **forty minutes** in `sudo apt-get install ffmpeg` and was then ended by its limit, and everybody behind it waited. Its log shows 25 KB a second from `azure.archive.ubuntu.com`: 13 MB took nine minutes.
There is a shared step now that keeps the packages in the cache of GitHub, tries another server after 150 seconds and lets apt itself compare what is there: `.github/actions/ffmpeg/action.yml`. `release.yml` and `assets.yml` use it already. In `ci.yml` one line is to be changed: `- run: sudo apt-get install -y --no-install-recommends ffmpeg` becomes `- uses: ./.github/actions/ffmpeg`
(its `if:` stays). A `timeout-minutes: 12` beside it would let everything after it speak in any case.

**Seen from outside** (2026-12-30-a, 13:19 UTC), because `ci.yml` is yours: the first complete run with sixteen parts (52745828544) was over after 76 minutes, and nothing was stopped. All of it is 5.9 hours now instead of eight. But part 11 needed **51 of its 54 minutes**: the 21 tests of `room` draw in 3D and stand side by side. The next longest are 38, 35 and 34 minutes, most others 11 to 20.
One more test there and the part is cut off. Please make it twenty parts (`part: [1, …, 20]`, "of 20" in the name, `--shard=${{ matrix.part }}/20`); eight at a time can stay. Eleven parts were green, the eight red tests of the others are in *Next* of [my page](../docs/journal/2026-12-30-a.md).
