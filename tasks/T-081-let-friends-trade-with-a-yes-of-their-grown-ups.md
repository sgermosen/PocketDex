---
id: T-081
title: Let friends and families trade a Brumigo, with a yes of the grown-ups
phase: 1
tier: opus
size: L
area: server
status: taken
since: 2026-12-30 05:20
by: 2026-12-29-a
needs: [T-080]
files: [apps/server/src/db/migrations/012_trades.sql (new), apps/server/src/services/trades.ts (new), apps/server/src/services/trades-table.ts (new), apps/server/src/services/approval-texts.ts, apps/server/src/services/guard.ts, apps/server/src/services/gifts.ts, apps/server/src/services/index.ts, apps/server/src/services/live.ts, apps/server/src/routes/trades.ts (new), apps/server/src/routes/index.ts, apps/server/src/jobs/cleaning.ts, apps/server/src/jobs/metrics.ts, apps/server/src/mail/texts.ts, packages/core/src/creature.ts, packages/core/src/api.ts, packages/core/src/routes.ts, packages/core/src/balance.ts, packages/core/test/friends.test.ts, apps/mobile/test/privacy-gate.test.ts, apps/server/test/trades/* (new), apps/server/test/adapters/mail.test.ts, apps/server/test/friends/approvals.test.ts, docs/legal/DATA_MAP.md, docs/legal/SAFETY_CONCEPT.md, docs/COMPLIANCE.md, docs/SECURITY.md, docs/MASTER_PLAN.md, docs/DEPLOYMENT.md, apps/server/README.md]
verify: npx vitest run --project server trades/ friends/ && npx vitest run --project core friends && npx vitest run --project mobile privacy-gate
parts: [routes/GET /v1/trades, routes/POST /v1/trades, routes/POST /v1/trades/:id/answer, routes/POST /v1/trades/:id/confirm, routes/DELETE /v1/trades/:id]
---

## Goal
Two people lay a Brumigo each on the table, both nod, and when a child takes part a grown-up of its family says yes. Then both change hands in one moment, or neither does. Nobody can lose a Brumigo twice, get one twice,
or be shown one and given another. The screens are T-063.

## Read first
- `apps/server/README.md`: "Change a player", "Decided for everything between families". The code of T-080: `services/approvals.ts` (desks), `services/friends.ts` (`related`, `ending`), `apps/server/test/friends/support.ts`
- `packages/core/src/rules/system.ts`: `sysTrade`. `packages/core/src/creature.ts`: `canTrade`, `offeredCreature`. `packages/core/test/friends.test.ts` from "shows another family who it is" on
- `packages/core/src/api.ts`: `TradeInfo`, `CreateTradeRequest`. `docs/SECURITY.md` 2.6. `docs/legal/RELEASE_CHECKLIST.md` 6.2, 6.4, 6.5

## What is there already
- `sys.trade { giveUid, receive: Creature }` takes one away and adds the other: level cut to what the keeper can lead, one heart at most, no pet name, `origin: 'trade'`, a new `uid`. It only refuses a `uid` that is not there (`notFound`) and `bound` (`forbidden`).
  **Everything else is up to you:** `canTrade(state, creature)` is false for `bound`, favourites, first friends, the buddy and the team
- `offeredCreature(creature)` → `{ uid, speciesId, level, prismatic, size, metRealm }`: the only shape in which a Brumigo may be shown to somebody else
- `state.safety.trading`: `family` (children at the start), `approved` (grown-ups at the start: also friends) or `off`
- `player_days.trades` counts finished trades per player and local day by itself (event `trade.done`), the ledger writes both sides with the reason `trade`
- `BALANCE.limits.tradesPerDay` (5) exists and nobody enforces it. `clockOfDay(day).now` is noon of a day
- From T-080: `friends.related(db, a, b)` → `'family' | 'friend' | null`, the list `friends.ending`, `approvals.ask`, `approvals.drop`, `approvals.desks`, `ApprovalInfo.trade` and `other`, the notice `approval`, one mail a day
- `contentWith(live, language)` in `@game/content` gives the names in another language, but makes the whole content anew on every call

## Steps
1. **Core.** Next to `canTrade`: `tradesWith(safety: SafetySettings, relation: 'family' | 'friend'): boolean` (`approved` both, `family` only family, `off` nobody) and `stillAsShown(shown: OfferedCreature, now: Creature): boolean` (same species, colour and size, level not
   lower: a Glow-Up makes another Brumigo out of it). `BALANCE.limits`: `tradesOpen: 5`, `tradeDays: 7`. **Contract:** `POST /v1/trades/:id/confirm` gets `body: { getUid: string }`, the `uid` of the Brumigo that this player saw on the other side. Without it
   somebody could exchange his own one in the second before the other one nods. `BODIES` in `privacy-gate.test.ts` wants an example.
2. **`012_trades.sql`**: `trades(id UUID PK, from_id, to_id UUID → players CASCADE, from_offer JSONB, to_offer JSONB NULL, wants TEXT, from_nod BOOLEAN, to_nod BOOLEAN, status TEXT CHECK (the six of TradeInfo), created_at, expires_at, ended_at BIGINT, CHECK (from_id <> to_id))`,
   one index each on `from_id` and `to_id` where `ended_at IS NULL`.
3. **`LiveStore.contentIn(language: string): GameContent`**: `content` for `en`, otherwise `contentWith(this.config, language)`, kept until the next version. T-082 needs it too; whoever comes first adds it.
4. **`Trades`** (a field of `Services`). One private function `atTheTable(id, session, work)` for every step on an existing trade: transaction → read the row → not one of the two → `notFound` → lock the families of the children among the two, in the order of their ids (only
   `confirm` writes questions, but one order for all is easier to trust) → `players.lock(t, [from, to])` → the trade `FOR UPDATE`. Over means: `ended_at` is set or `expires_at` has passed.
   `check(me, other, relation, creature)`, used by `create` and `answer`, in this order: `related` is null or nobody there → `notFound`; `tradesWith(me)` → `forbidden`; the other one is paused or `tradesWith(other)` says no → `refuseGame('notReady')`, never why; the creature is not
   mine → `notFound`; `canTrade` → `forbidden`; it lies on another table (`from_offer->>'uid'` or `to_offer->>'uid'` of a trade that is not over) → `conflict`; five trades done today (`player_days` of the local day of my `guard.tz`) → `refuseGame('dailyCap')`
5. **The routes** (`routes/trades.ts`). All three `POST`: access `proof`, limit 120 an hour by family. `giveUid`, `getUid` at most 40 characters; `wants` must be a species of `live.content`, otherwise `invalid`
   - `GET /v1/trades`, access `player`: mine that are not over, newest first, then those that ended in the last seven days. `createdAt` and `expiresAt` are noon (UTC) of their day: at what time a child plays is nobody's business
   - `POST /v1/trades`: with oneself → `invalid`; the same creature for the same person is on the table already → that trade is the reply, nothing new; `tradesOpen` own offers → `refuseGame('busy')`; row `open`, `expires_at` in `tradeDays`
   - `.../answer`: only `to` (for `from`: `notFound`); over or `waitingParent` → `conflict`; writes `to_offer`, `answered`, **both nods off**. The same creature again changes nothing
   - `.../confirm`: over, `open` or `waitingParent` without a new nod → `conflict`, but a nod that is there already → the trade; `getUid` is not the one on the other side → `conflict`; `dailyCap` as above. After the second nod: no child → `finish`; otherwise
     `waitingParent`, `expires_at` once more in `tradeDays`, and `approvals.ask` **once for each family that has a child in it**, `kid` = its child (two brothers: the one who offered)
   - `DELETE`, access `player`, limit 120 an hour by session: `done` → `conflict`, over → `{ ok: true }`, else `cancelled`, `approvals.drop`. Either side, at any moment, without a reason
   - every change: notice `trade` to both players. No mail except the one of `approvals`, no words such as "waits for you"
6. **`finish(t, trade, from, to)`**, with both locked: `related`, `tradesWith` for both, nobody paused, both creatures there, `canTrade`, `stillAsShown`. Something is not right → `cancelled`, `approvals.drop`, and **no error**: the reply is the trade with this status, so nothing is rolled back.
   Otherwise take both creatures out of the locked states **first**, then `players.give` twice with `sys.trade`, `players.save(tell)` twice, `done`, `ended_at`.
7. **The desk `trade`** in `approvals.desks`: `describe` → null unless `waitingParent` and not over; `trade: { give, get }` seen from the child, `other`, `detail` with both species in the language of the grown-up (`live.contentIn`). `lock` → the two players and the grown-up in one
   `players.lock`, then the trade. `decide`: no → `cancelled`, the question to the other family goes; yes → when no question of this trade is without a yes: `finish`.
   **A child needs the yes also when the other side is its own mother**: one rule without exceptions, behind the door for grown-ups, and what `RELEASE_CHECKLIST` 6.5 promises
8. `friends.ending`: trades between the two that are not over → `cancelled`, questions gone, notice. **Jobs:** `removeExpired` sets what has run out to `expired` with `ended_at = expires_at` and drops its questions; `removeOld` deletes 90 days after `ended_at`.
   **Export** `trades`: day, what I gave, what I got, the invented name of the other one, status. Deleting a player removes the rows by the foreign keys
9. **Tests** in `apps/server/test/trades/`. A Brumigo that may be traded: `hand(world, phone, [{ type: 'creature', speciesId: 'soxolo' }])`, then `creature.team` with `uids: []`, because a new one sits down in the team by itself.
   - the four ways: two children of two families, child with own parent, two siblings, two grown-ups; every light from both sides
   - at the same moment: both nod; both families say yes; one says yes and one no; nod against `answer` with another creature; nod against `DELETE`; one creature offered to two friends; `finish` against the end of the friendship; every one of them twenty times
   - between the nod and the yes: the creature goes into the team, becomes the buddy or a favourite, has a Glow-Up (cancelled) or a level more (done)
   - repeated: every call twice; a proof used twice; the sixth of a day; a trade that has slept for eight days; `off`, `family` with a friend; paused; a child with another family's trade id
   - **never more, never fewer:** a few hundred random steps of three players. Afterwards the multiset of species, colour and size of all three together is the same, no `uid` twice, and `findMismatches(world.db)` from `src/cli/reconcile.ts` finds nothing
   - the names test of 6.2: "Zebra123" (`creature.rename`) and "Quagga456" (`PATCH /v1/family`) never appear in a reply, a mail or a line of the log that belongs to the other family
10. **Documents:** DATA_MAP part E and section 6: built. SECURITY 2.6: a trade needs no idempotency key, because one creature lies on one table only and a nod names what it saw. SAFETY_CONCEPT 3, row "Push a child into a trade or a purchase", and COMPLIANCE 5, row "Families: contact": built.
11. **Take the kind `purchase` away** from `ApprovalKind` (`packages/core/src/api.ts`), the check of the table `approvals` and the two texts in `apps/server/src/mail/texts.ts` ("would like something from the family store"). Nothing can make it, and it
   says the opposite of charter E9: a child sees no store and cannot ask for one.

## Easy to get wrong
- **Throwing inside `tx` takes everything back.** A trade that is cancelled because something changed must be committed: return it, do not throw
- The database in memory has one connection: "at the same moment" proves something only on a real one: `docker compose -f infra/compose.test.yml up -d --wait db`, then
  `TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:54319/postgres npx vitest run --project server trades/ --maxWorkers=2`
- The offer is a picture of the moment. Never build the reply from the state of the other player: there is a pet name in it, and an exact time
- Phones play offline, so nothing can be reserved. A creature that has gone into the team meanwhile is a normal case, not an attack: no `signal`
- `dailyCap` is asked when a player acts, not when a grown-up says yes the next morning
- No value, no "fair" or "unfair", no countdown. `wants` is a wish and is never checked against the answer

## Done when
- [x] Release checklist 6.2, 6.4 and 6.5 are played by tests for trades
- [x] The tests are green on a real PostgreSQL, twice in a row
- [ ] A second agent has read `atTheTable`, `check` and `finish` and looked for a way to double or lose a Brumigo
- [x] T-063 has been read again: `getUid` in the nod, a trade that comes back as `cancelled`, `notReady` for "not possible right now"
- [ ] `npm run check` is green

## Seen from outside
**From the lane of T-063** (2026-12-29-a, 30 December 04:33 UTC): the screens needed four small things of your first step, so they are in the code already, exactly as this task describes them: `body: { getUid }` of `POST /v1/trades/:id/confirm` in `routes.ts` with its example in
`privacy-gate.test.ts`, `BALANCE.limits.tradesOpen` and `tradeDays`, and `tradesWith` in `creature.ts` with a test in `core/test/friends.test.ts`. The screens treat a trade that comes back as `cancelled` from any call as normal. → `stillAsShown` is there, too.

**From the run on GitHub** (2026-12-29-a, 06:22 UTC): `test/trades/storm.test.ts` was red (run 52692749143, `4f2a770`): `{"expired":7,"cancelled":2,"done":8}`, *expected 8 to be greater than 10*. All books were right, only the number of finished trades hangs on how quick the machine is. Play until enough of them are done (with an end), instead of a fixed number of rounds,
or make the dice friendlier: a storm in which eight trades are finished proves little. → It blows now until 20 trades have come to a good end, somebody has left and refusals were heard, at most 20 times as many rounds as asked for; and the dice are friendlier.

## Where it stands
**Works,** seen in tests in memory and on a real PostgreSQL: all five routes, the question to the grown-ups and the yes of each family; both move in one moment or nobody does; every race of step 9 twenty times (`same-moment.test.ts`);
a storm of 3,200 random steps of four people, eight at once, without one Brumigo more, less or changed (`ROUNDS=400 SEED=7`, `storm.test.ts`); the jobs, the export, somebody who leaves (`afterwards.test.ts`); what a grown-up reads, and the names of checklist 6.2 (`questions.test.ts`).
The kind `purchase` is gone. The documents of step 10 say it, and so do `COMPLIANCE` (G4, G23), `MASTER_PLAN`, `DEPLOYMENT` 8 and the guide of the server.
**The tests can turn red:** 71 rules of `trades.ts`, `trades-table.ts`, `routes/trades.ts` and `jobs/cleaning.ts` were broken one after the other in a copy, on PostgreSQL. 65 were found at once, five after sharper tests (each of them seen red since then). The last one changed nothing: whether a step needs the original app is decided by `PROOF_ROUTES`, not by the route.

**Seen green at the end** (30 December, 07:22 to 07:26 UTC): `trades/ friends/` twice in a row on PostgreSQL (144 tests), once in memory (143, one of them needs PostgreSQL), the rest of `verify`, `accounts/ db jobs adapters/mail`, the tests of the documents, the types of all parts, the lint of these files.

**The whole check** (07:31 to 07:41 UTC, each part to its end): types, looks, content and tasks green. 5,964 tests green, three red and one file not formatted, none of them about trades: `outing/Handshake.tsx` took two files of the globe, `release.yml` was not formatted (both repaired since then);
`e2e/stage.spec.ts` takes `garden-guests.ts`, which leads to core (its builder is in the middle of it); `play/import.test.ts`, "has room for everybody", needs 6 seconds alone and more than its 20 when the machine is full. So the last box stays open.

**The second pair of eyes** (somebody who has not built this, 30 December, from 08:00 UTC) found four holes. Each one gets a test in `test/trades/attacks.test.ts`:
- **The exact time at which the other child nodded** stood in the question to the grown-ups (`createdAt`) and in the export (`askedAt`), while DATA_MAP promises the day and never the time. Decided: a question shows noon of its day, all kinds alike, because
  the phone sorts by it and the list comes in the right order anyway; the export tells the day of a question about a trade, and still the time of one about a friendship, because there only the own child has done something
- **Asking again and again:** 120 tables an hour with the same Brumigo for the same friend who always says no. Its list was 100 lines of "Not this time", its phone was called 240 times in this hour, and every row stays for 90 days. Decided: a new number `tradeAsksPerDay` (20 within 24 hours for the same person,
  whatever became of them), counted in `trades`. 20 and not less, because whoever shows somebody else needs a new table every time, and children love to show. The answer is `notReady`: the phone says "That is not possible with {name} right now", and that is true and blames nobody
- **Everybody whom the second one has shown on a table** (`to_shown`) was stored, and neither the export nor DATA_MAP said so
- **An answer in the very last millisecond of its week** ended with `500`: `decide` asked for the time once more, and between two statements it had run out. Nothing was lost, but a grown-up read that our server is broken. Decided: the time counts at the moment
  in which the table is locked (`lock`), and whoever came in the last moment has come in time

**All four are repaired,** each with a test that was seen red without the repair (`test/trades/attacks.test.ts`, `afterwards.test.ts`). What nobody had played yet is in `crowd.test.ts`: ten offers and seven last nods at once, two grown-ups of one family, a family or the grown-up who signs is
deleted meanwhile, somebody moves out for ever, a pause, the job at the last moment, everybody does everything. `attacks.test.ts` also ends the server between any two statements of every step: nothing has happened then, and the same again works. The helpers for "at once" are in `at-once.ts` now.

**The very next step:** the verify command on both databases, the whole project once, then the last two boxes.

**For whoever attacks it:** `check` (before somebody lies on a table), `pair` (can both still move?) and `finish` in `services/trades.ts`. Ideas: a `uid` that means somebody else, a nod that arrives late, a yes for something that has changed, the limit of a day, two tables of the same two people,
somebody who is deleted meanwhile, what the other family learns from an error, a time or an order.

**Which file has what:** `services/trades-table.ts` the row and its picture for the players, `services/trades.ts` the rules (`check` before anybody lies on the table, `pair` whether both can still move, `finish` the moment itself),
`services/approval-texts.ts` the sentence for a grown-up, `routes/trades.ts` the five routes, `test/trades/support.ts` everything that a test needs.

**Decided** (2026-12-29-a):
- **`dailyCap` is counted in `trades`, not in `player_days`.** `services/day-book.ts` books a trade on `state.day.dayKey`, the last day on which somebody *played*, because a command of the server never begins a day; and it books nothing for
  somebody who has never played. Whoever does not sync today could trade without an end. So `trades` keeps the local day of both sides (`from_day`, `to_day`), by the same clock as gifts: the later one of "today" and `guard.day`
- **A `uid` never means two different Brumigos on one table.** A nod names only a `uid`. After a Glow-Up it is still the same `uid`, so somebody could lay it down again as another species while the nod for the first picture is on its way.
  So the row remembers which species every `uid` was when it was shown there (`to_shown`), and the same one with another face is a `conflict`: a new table is needed
- **The second nod asks first whether it is still possible.** If not, the trade is `cancelled` at once, and no grown-up gets a question about something that cannot happen any more
- **All have said yes** means: for every family with a child in the trade there is a yes in `approvals`. "No question is open" would also be true for a question that has gone
- **Whole indexes on `from_id` and `to_id`** instead of partial ones: the list and the foreign keys look for ended trades, too
- **At the second nod of two grown-ups the five a day of the other side count too** (`notReady`, never why). Otherwise somebody could nod on fifty tables and let the others finish them. When a grown-up of a child says yes later, nobody counts any more
- **A question about somebody who is paused is shown,** and a yes leads to `cancelled`. The family is not told why, and nothing rests for weeks
- **After the first of two families has said yes the players hear nothing:** what the other family has decided is nobody's business, and it would only make children press
- **`create` with the same Brumigo for the same person is the same table; `answer` with one that is still as it was shown changes nothing,** so the nods stay. A phone may repeat both after a bad connection
- **To leave a trade whose time is over is fine and changes nothing:** the job writes the end, and nobody gets an error for tidying up
- **The mail to a grown-up says only "would like to trade a creature"**: the other one may be the mother herself or a brother, so "with a friend" would be wrong
- **The job never waits for anybody** (`FOR UPDATE SKIP LOCKED`, two statements of their own). It would hold a trade and wait for a question while somebody who deletes a player holds the question and waits for the trade. Whoever is left out comes a few minutes later, and everybody sees `expired` already
- **Open questions about trades that have gone with a player** go in the same job, not once a day: no foreign key leads from a question to a trade
- **The numbers of the day count finished trades in `trades`,** not half of the sum in `player_days` (`jobs/metrics.ts`): one side that has not played that day made half a trade, and that is none
- **`CLOSED_PATHS=/v1/trades …` alone does not stop everything:** the yes under `/v1/approvals` finishes a trade to which both have nodded. `docs/DEPLOYMENT.md`, 8, says so now
