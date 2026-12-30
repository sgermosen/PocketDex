---
id: T-085
title: Help families from the console, with two people for large gifts and one decision for every suspicion
phase: 1
tier: opus
size: L
area: admin
status: taken
since: 2026-12-30 07:28
by: 2026-12-29-a
needs: [T-084]
files: [packages/core/src/four-eyes.ts (new), packages/core/src/index.ts, packages/core/src/balance.ts, packages/core/test/four-eyes.test.ts (new), packages/core/src/api.ts, packages/core/src/routes.ts, packages/core/test/routes.test.ts, apps/server/src/db/migrations/021_support.sql (new), apps/server/src/services/support.ts (new), apps/server/src/services/support-table.ts (new), apps/server/src/services/index.ts, apps/server/src/services/grant-schema.ts (new), apps/server/src/services/signals.ts, apps/server/src/services/settlement.ts, apps/server/src/services/orders.ts, apps/server/src/services/sessions.ts, apps/server/src/services/sync.ts, apps/server/src/services/command-schema.ts, apps/server/src/adapters.ts, apps/server/src/store/apple.ts, apps/server/src/routes/console-families.ts (new), apps/server/src/routes/index.ts, apps/server/src/jobs/cleaning.ts, apps/server/test/console/families.test.ts (new), apps/server/test/console/gifts.test.ts (new), apps/server/test/console/pauses.test.ts (new), apps/server/test/console/rubbish.test.ts (new), apps/server/test/console/support-storm.test.ts (new), apps/server/test/console/support-attacks.test.ts (new), apps/server/test/console/support.ts, apps/server/test/grant-schema.test.ts (new), apps/server/test/shop/settlement.test.ts, apps/server/test/adapters/apple-store.test.ts, apps/admin/src/ui/texts.ts, apps/admin/src/pages/players/dialogs.tsx, apps/admin/src/pages/players/texts.ts, apps/admin/src/pages/players/player.tsx, apps/admin/src/pages/players/lists.tsx, apps/admin/src/pages/players/creatures.tsx, apps/admin/src/pages/grants/grants.tsx, apps/admin/src/pages/risk/risk.tsx, apps/admin/src/parts/order-table.tsx, apps/admin/src/parts/texts.ts, apps/admin/src/pages/orders/orders.tsx, apps/admin/test/fake/handlers.ts, apps/admin/test/fake/world.ts, apps/admin/test/fake-server.test.ts, apps/admin/test/walk/tour.cjs, infra/caddy/Caddyfile, infra/test.sh, apps/server/README.md, docs/SECURITY.md, docs/DEPLOYMENT.md, docs/MASTER_PLAN.md, docs/legal/DATA_MAP.md, docs/legal/SAFETY_CONCEPT.md]
verify: npx vitest run --project core four-eyes && npx vitest run --project server console/ shop/ apple-store && npx vitest run --project admin
parts: [routes/GET /admin/api/players, routes/GET /admin/api/players/:id, routes/POST /admin/api/players/:id/grant, routes/POST /admin/api/players/:id/suspend, routes/GET /admin/api/grants, routes/POST /admin/api/grants/:id, routes/GET /admin/api/risk, routes/POST /admin/api/risk/:id, routes/GET /admin/api/orders, routes/POST /admin/api/orders/:id/refund]
---

## Goal
A family writes to us because a reward got lost, something was bought twice, or an account was paused by mistake. The support team finds the player, sees what happened and puts it right: small things alone, large things with a second person, everything with a reason in the log. The pages are finished; this task gives them the real server.

## Read first
- `apps/admin/test/fake/handlers.ts` from `GET /admin/api/players` to `POST /admin/api/orders/:id/refund`, and "gifts and refunds" in `apps/admin/test/fake-server.test.ts`: replies, errors and log lines that the pages expect
- `apps/admin/src/pages/players/texts.ts`, `pages/risk/texts.ts`, `pages/grants/texts.ts`: what we promise the people who press the buttons
- `apps/server/src/services/settlement.ts` (`grant`, `refund`, `notice`), `services/players.ts` (`lock`, `give`, `save`), `services/signals.ts`
- `apps/server/README.md`: "Change a player" and its order of locks

## What is there already
- From T-084: `services.staff.guard` for `access` (session `{ id, staffId, email, role }`), limits by `session`, `services.audit.write(db, { staff }, action, target?, detail?)`, `colleague(world, role)` in tests, and `access.test.ts`, which finds your routes by itself
- `players.lockOne(t, id)` (`notFound` when nobody is there), `apply(row, command)` → a result that can say no, `give(row, command)` throws, `save(t, row, { tell: true })`, `read(db, id)` without a lock. `sys.grant { grants, reason }` checks ids and amounts; nothing is stored before `save`
- `players` has the columns `nickname`, `level`, `created_at`, `last_day`, `suspended`. `accounts.email_hash` = `lookup.hash('email', normalEmail(address))`. The phones of a player: `sessions` and `devices`, see `sessions.list`
- `players.suspended` works everywhere: every request answers `suspended`, except the routes with `whileSuspended` (log out, export, delete). Nothing sets it today
- `signals(player_id, at, rule, points, detail)`, 180 days, one per rule and day. `SIGNAL_POINTS` in `services/signals.ts`
- `settlement.refund(orderId, note)`: takes back what is left, once; a repeated call returns the order; not paid → `conflict`. `ORDER_COLUMNS`, `orderInfo(row)` in `services/orders.ts` (`forPlayerId` is `''` when the player has gone)
- In tests: `buyer`, `buy`, `pack`, `pass`, `confirm` in `apps/server/test/shop/support.ts`; `world.store`

## Steps
1. **What is large** is a rule, so it goes into core: `needsSecondPerson(grants: readonly Grant[]): boolean` in `four-eyes.ts`, numbers in `BALANCE.support` (`items: 10`, `amount: 500`). Large: `pass`, `creature`, `meet`, `cosmetic`, `seed`, `pot`; more than 10 items **together**; more than 500 of buttons, thread, light or experience, each added up. The pretend server
   uses it instead of its own `isLarge` (which forgot `seed` and `pot`).
2. **`021_support.sql`**: `pending_grants(id UUID PK, player_id UUID → players CASCADE, requested_by UUID → staff, grants JSONB, reason TEXT, created_at BIGINT)`, index on `player_id`; `players.risk_cleared_at BIGINT`; indexes `audit (target, at) WHERE target IS NOT NULL` and `players (created_at, id)`.
3. **`Support`** (`services/support.ts`) and the area `consoleFamilyRoutes` in `routes/console-families.ts` (one line in `AREAS`). Every reason and note: trimmed, 5 to 300 characters. Every list with a `cursor`: 25 rows, `next` = `<created_at>.<id>` of the last row, checked by the schema. The exact form of a gift is
   `grantSchema` in `services/grant-schema.ts`: `z.discriminatedUnion('type', …)` of strict objects, `satisfies z.ZodType<Grant>`. T-086 needs it as well: whoever comes first writes it.

   | Route | Says no | Log (target = the player) |
   |---|---|---|
   | `GET players[?query, cursor]`, 120 a minute | - | - |
   | `GET players/:id`, 300 an hour: a stolen session must not copy everybody | `notFound` | `player.view`, once an hour for each colleague and player |
   | `POST players/:id/grant { grants: 1 to 20, reason }`, 60 an hour | `notFound`; `invalid` for what the rules refuse | `player.grant { grants, reason, status }` |
   | `POST players/:id/suspend { suspended, reason }`, 60 an hour | `notFound` | `player.suspend` or `player.resume { reason }` |
   | `GET grants` | - | - |
   | `POST grants/:id { approve }` | `notFound` when somebody was quicker; `forbidden` for a yes to the own request | `grant.approve` or `grant.reject { grants, reason, requestedBy }` |
   | `GET risk` | - | - |
   | `POST risk/:id { decision, note }`, `:id` = the player | `notFound` | `risk.clear` or `risk.suspend { note }` |
   | `GET orders[?status, cursor]`, newest first, `status` from `OrderInfo` | `invalid` | - |
   | `POST orders/:id/refund { reason }`, 60 an hour | `notFound`, `conflict` | `order.refund { reason }`, target = the order |
4. **Search.** With an `@`: only the whole address, through its look-up hash → everybody in this family, because support mostly needs the child. Otherwise: part of the name (`ILIKE`, with `%`, `_` and `\` escaped), or, from four characters of `[0-9a-f-]` on, the beginning of the id of the player or of the family. Newest first. Never a search by anything that a child has typed.
   `risk` = sum of the points after `risk_cleared_at`, at most 100.
5. **One player.** `state` from `players.read`, but **every `creature.nickname` is replaced by `'*'`**: the page shows only that there is one, and a promise that depends on a page is none. The last 120 lines of the ledger, 100 orders, 200 signals (also the forgotten ones: the page says "stay in the list"), phones with a session. No address, no name of the family.
6. **Give.** Transaction: `lockOne`, then the gifts that this player got from support in the last 24 hours without a second person (`audit`: `player.grant` with `status: 'granted'`). Try `sys.grant` with the reason `support:<reason>` on the locked row, also for a large one: a wrong id shows now and not after the approval. `needsSecondPerson([...those, ...new])` → do not
   save, write `pending_grants`, `pending`; otherwise `save(tell)`, `granted`. Because the player is locked first, two halves of a large gift at the same moment cannot both pass as small.
   **Decide:** read the player of the request without a lock, `lockOne`, then the request `FOR UPDATE`; not there → `notFound`. A yes: `sys.grant`, `save(tell)`; what the rules refuse now → `invalid`, and the request stays. Delete it, write the log. `PendingGrant.requestedBy` is the address of the colleague: the page compares it with the own one.
7. **Pause** (from both routes the same function): lock the player, write `suspended`, `notices.send(t, { ended: { player } })`, so that an open line ends (T-083). **The sessions stay:** the family must be able to log in, export and delete. Nothing to change → `{ ok: true }` without a line in the log.
   **Risk queue:** everybody who is not paused and has at least 40 points (`RISK_QUEUE_FROM`, a new constant beside `SIGNAL_POINTS`) after `risk_cleared_at`, most points first, at most 100, each with these signals, newest first. `clear` sets `risk_cleared_at` to now: new signals bring somebody back.
8. **Refund.** `settlement.refund(orderId, note, also?: (t: Tx) => Promise<void>)`: `also` runs in the same transaction and only when this call has changed something; there the log is written. The note in the order is `refunded by support`; the reason stays in the log.
   **A bug on the way:** `grant()` delivers a refunded order again as soon as a message without a receipt comes. That is right only for Apple's `REFUND_REVERSED`. Google and Apple repeat and mix up their messages, so today a late "bought" after a refund gives everything back for nothing. `StoreNotice` gets `again?: true` (only `REFUND_REVERSED` in `store/apple.ts`),
   `Payment` hands it on, and a refunded order stays refunded without it.
9. **The front door** keeps the address of a request in its lines about problems, also `?query=me@example.com`. In `infra/caddy/Caddyfile` the filter for `request>uri` hides everything behind `?` as well, with one expression for both cases, for example `"^(/v1/atlas/).*|[?].*$" "$1"`. Try it with a stopped server behind it.
10. **Export and end.** `exporters.set('support', …)`: requests that wait, and the lines of the log about this player (without `player.view`), each with time, action, reason, **without** the names of colleagues. Deleting a player takes `pending_grants` along; lines of the log stay for their 24 months with an id that leads to nobody. `removeOld`: requests older than 90 days.
11. **Tests** in `families.test.ts`: each search, `%` as a name, somebody else's cursor; a creature called "Zebra123" and an email address appear in no reply; small, large, two small ones that are large together, twenty small ones at the same moment; yes and no at the same moment, yes twice, the own request, a request for a player who has gone; pause: every route that is open for paused players
    works, all others say `suspended`, and again after the pause; the risk queue before and after `clear`; refund twice, at the same moment as one from the store, of an order without a player. In `settlement.test.ts`: "bought" after "refunded" in the wrong order changes nothing, `again` brings it back (`apple-store.test.ts`: the line for `REFUND_REVERSED` gets `again: true`).
12. **Documents.** SECURITY 1: what "large" means. SECURITY 3 says that a purchase writes "audit": it does not, the order itself is the record, and only what a colleague does gets a line in the log. DATA_MAP: two rows let support see pet names, "Names of creatures" (`creatures[].nickname`) and "Pet names" in section 5; both are wrong after this task; new lines for requests and `risk_cleared_at`. README: a row "Support" under "Decided for everything between families": what a pause stops and what it leaves.

## Easy to get wrong
- Order of locks: player first, then the request or the order. `settlement.refund` already does it
- `give()` throws an answer that the page would read as "somebody was quicker" (`notFound` for an unknown item). Use `apply()` and turn a no into `refuse('invalid', result.message)`
- Prove "at the same moment" on a real PostgreSQL: `docker compose -f infra/compose.test.yml up -d --wait db`, then
  `TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:54319/postgres npx vitest run --project server console/ shop/ --maxWorkers=2`
- The points block nobody, and no job may ever set `suspended`. Children get the benefit of the doubt: so say the page and our terms
- Do not write a mail here. The letter about a pause, which our terms promise, is T-088
- Nothing about where somebody is, and no search by district, language or age: this page is for a family that has written to us, not for looking around

## Done when
- [x] The pages Players, Grants, Risk queue and Orders work in `npm run dev` with a player of your own
- [x] Tests are green on both databases, and a refund cannot be undone by a late message
- [ ] A second agent has tried to give himself a creature, alone, in small pieces and with an own approval
- [ ] `npm run check` is green and the ten routes are gone from `npm run status -- --details`

## Where it stands
**Works, with tests on both databases:** all twelve steps. `families.test.ts` (looking, orders, export), `gifts.test.ts` (giving and deciding), `pauses.test.ts` (pause, risk queue), `rubbish.test.ts` (every field with rubbish, the limits), `support-storm.test.ts` (everything at once and at random; longer with `ROUNDS=300 SEED=7`), `grant-schema.test.ts` (the form of a gift alone). The front door hides everything behind the question mark, tried with the real caddy 2.11.9 and a server behind it that was stopped, and one that broke off; `infra/test.sh` looks at it in the rehearsal on GitHub, which was green with it on 30 December, on Intel and on ARM.
**The four pages in a real browser** with `npm run dev`, an empty database, four families over HTTP and three colleagues with clicks: found by name, id and address; 150 buttons at once and 400 more only with a second person; the own request can only be taken back; whoever comes too late reads that somebody has decided; one of two passes refunded, the lantern stays; an outfit paid twice says why it was not delivered; harmless, pause and resume; the paused phone reads its export with the reason; the log names the colleagues. No name of a creature, of a family and no address was in any answer.
**The last run** (30 December, 11:00 UTC): the `verify` command, `console/`, `shop/`, `friends/cleaning` and `jobs` in memory (293 tests), the first three on PostgreSQL (227), the console (363), all types, lint, recipes, content and backlog are green. On GitHub, with all of this in it (`cdf16687c`), 6508 tests were green and one was red, the sky of the app, which is green again since. Here `npm run check` stops at two things of others: a private visit that is not in git (`e2e/zz-friends-everybody.spec.ts`), and `tools/test/parade.test.ts` (T-265 knows why).
**Attacked by somebody else** (third box, from 10:30 UTC on 30 December, tests in `support-attacks.test.ts`): five holes, all repaired with a test, see below. 18 of the new protections taken away one by one in a copy: all noticed. `ROUNDS=300` with three new seeds on PostgreSQL, before the repairs: green. The documents say all of it.
**Missing:** `verify` on both databases after these repairs, the whole project `server` once, the four pages once more in front of the real server. **Next step:** run them, then `node tools/tasks.mjs done T-085`.

### Decided on the way
- **What nobody knows is large.** `needsSecondPerson` says yes to every kind of gift that it does not name, and to a number that is no whole number above zero: a new kind in core can never slip through as small, and a minus can never make a sum smaller
- **The 24 hours are a number of the rule** (`BALANCE.support.hours`), like the ten items and the 500
- **`support-table.ts` beside `support.ts`:** what the pages only show and what changes something are two files, like `staff-table.ts` and `staff.ts`
- **A name is searched with `strpos(lower(name))` instead of `ILIKE`:** the same answer, and no sign of the text means anything, so nothing has to be escaped and forgotten
- **A whole id goes over the index.** The grants page asks once for every line that it shows
- **A reason with an email address is refused** (`invalid`, the page shows the sentence): the log keeps it for 24 months, longer than an account that ends, and lines of the log hold no addresses. Signs that nobody can see become a space: a NUL or half an emoji would end in an error of the database
- **At most 100 requests and 100 suspicions at once,** newest or worst first. The others come up as soon as somebody has decided. Of one player in the queue the newest 50 signals: eight rules and 180 days would be a page without an end
- **After "harmless" a signal of the same rule counts again at once.** `signal()` writes one per rule and day, so without this the page would promise "new signals can bring it back" and be wrong for a day
- **`POST risk/:id` has the limit of `suspend`** (60 an hour): it can pause as well, so without one it would be the way around the other
- **`player.view` twice at the same moment is one line:** the own row in `staff` is the queue
- **Export:** also `order.refund` lines about orders of this player, although their target is the order
- **An apostrophe in a search is sent as `%27`** (`routeUrl` in core): that is how every browser sends it, and the signature is about what arrives. Before, the search for o'brien@example.com ended in "log in again"
- **A look that another payment has brought as well stays after a refund** (`settlement.ts`). The storm has found it: whoever had bought the Keeper Pass twice by mistake and got one of them back lost its lantern, although the other payment stood
- **The storm counts circles only while the team, the phones and the store are alone.** As soon as grown-ups change their rules or buy something, two requests can wait for each other: `families.ts` and `players.ts` lock with `FOR UPDATE`, and that also stops the quiet lock of every insert with a foreign key. The database notices it after a second and `tx` repeats, so nothing gets lost. T-222 is there for that: it has the numbers and the cure that I have tried in a copy (weaker locks in both files: no circle any more)
- **The family can read the reason of a colleague** (step 10 wants it in the export), so the console has to say it: `familyReads` in `apps/admin/src/ui/texts.ts` stands beside every reason about a player. Without it, somebody writes "his wife has called us", and he reads it. T-088 knows about it for its reason `danger`
- **`docs/SECURITY.md` said that a purchase writes a line into the log.** The order is the record of a purchase, only what a colleague does gets a line. The documents say that now
- **Nobody can buy for a paused player** (`orders.ts`, free since T-272 is done): the page promised it, but only the phone of the paused one was stopped, not the parent who buys for a paused child. The answer is `offerUnavailable`, because `suspended` would tell the phone of the parent that its own player is paused. What was ordered before is still delivered: the money is real
- **An old message about a refund is asked about once more** (`store/apple.ts`). Apple repeats it for three days when we did not answer, and may have taken the refund back by then. Nothing else would ever have repaired that
- **74 protections taken away one by one, in a copy:** each lock, each no, each line in the log, each limit. 70 were noticed by the tests as they were. A test that looked with capital letters could not see its own mistake, two moments were only seen with luck, and the form of a gift had no test of its own (`grant-schema.test.ts`, T-086 needs it without the rules): now all 74 are noticed
- **The filter of the front door has no `^`:** a request can carry the whole address in its first line, and then the square of the map stood in the log
- **The `note` of an order stands on the pages** (`AdminOrder` in `api.ts`), because a family that has paid and got nothing asks for the reason. It is in the words of our server, never of a person. The phones do not get it: `GET /v1/shop/orders` stays as it was
- **`StoreNotice.again` is `again?: boolean`** and not `again?: true` as in step 8, because `Payment.again` was a `boolean` already and gets handed on. Only Apple's `REFUND_REVERSED` sets it
- **A resumed account still has its points** until somebody says "harmless": to resume and to forget are two decisions, and the page has a button for each
- **A paused player can still get a gift.** Mostly the pause was our mistake then, and the reward is there when the child comes back
- **A request is never changed, only decided:** what the second person has read is what is given. Whoever comes too late reads that, and the list behind the dialog is loaded again (`grants.tsx`)

### Found by somebody else who has attacked it (30 December, from 10:30 UTC)
- **A dream seed from the bag is large** (`needsSecondPerson(grants, content)`). Ten grand seeds a day went through alone, as ten small items, and after 2.5 km each of them is a rare or epic creature: exactly *a creature, alone, in small pieces*. The rule asks the content what a thing does; one that it does not know is large. Chimes, rides and lanterns stay small: they only call somebody whom the family still has to win. To take it back, only the line with `'seed'` in `four-eyes.ts` has to go
- **A reason that nobody can see is no reason.** Five signs without any width, or five empty letters, were accepted, and the log and the export showed nothing. Now at least five characters have to be visible. The others stay in the text, because they hold an emoji together
- **A changed app could write 36 characters to the support team.** What it calls a command that only the server gives (`sys.…`) stood in the risk queue word for word, for 180 days: also an address or a telephone number. Now the signal says which of our own commands it was, or `sys.unknown`
- **The export names the days on which somebody of the team has looked** (`support.looked`), each day once however many colleagues and looks there were, in UTC like every time in this file, with the purpose and without who and when. That replaces step 10. So a look after midnight gets its own line in the log, also within the same hour: otherwise that day would be missing
- **The page of a player has a tab with the friends in other families** (the last wish under *Seen from outside*): name with a link, friends or not yet, since when, and the yes of both grown-ups with its day. Friends stand before requests, so that a hundred requests of others can never hide one. A grown-up who has left the game keeps the yes and loses the name, as in `010_friends.sql`

### Seen from outside
- From 2026-12-30-a, 30 December 03:40 UTC: `state.passUntil` is gone (T-223). `Belongings` in `pages/players/profile.tsx` says `t.passDays(state.passDays)` now, and `texts.ts` has the words. Both lines are changed on the branch already, nothing is left to do
- From 2026-12-30-a, 30 December 08:02 UTC: the review of the purchases has a finished repair with tests for three small faults in `services/settlement.ts` and `test/shop/settlement.test.ts`. It is not described here, because it is not in yet. **It is in since 09:18 UTC.**
  And when a page of the console shows an order: its `note` belongs on it, because since 07:30 UTC it says why something that was paid was not delivered
- From T-167, 30 December 04:20 UTC: `settlement.ts`, `adapters.ts` and `store/google.ts` have changed. Google's message brings its `receipt` now, so a late "bought" after a refund changes nothing any more (`settlement.test.ts`: "stays refunded when a late message says again that it was bought").
  Of the bug in step 8 only Apple's half is left. `Payment.again` is there and a refunded order stays refunded without it, but `notice()` says `again` for every message without a receipt, and that is every one of Apple's: give `StoreNotice` its `again?: true`, fill it for `REFUND_REVERSED` alone, and hand that on.
  A `REFUND_REVERSED` has a test in `settlement.test.ts` already ("about a refund that the store has taken back deliver once more"): its message needs `again: true` then. `StoreNotice` also has `environment`: please let `store/apple.ts` fill it, otherwise the purchase of a tester that only a message tells us about counts as money in `jobs/metrics.ts`
- **From 2026-12-29-a, 11:04 UTC, 30 December, please repair it now: `player.view` belongs into the export after all** (step 10 left it out). The European Court of Justice has decided that somebody may learn on which days and for what purpose others have looked at their data, and that the names of the colleagues stay out
  ([C-579/21, 22 June 2023](https://curia.europa.eu/jcms/upload/docs/application/pdf/2023-06/cp230107en.pdf)). So: one line for each day on which somebody of the team has opened this player, with the day and the purpose in plain words (*our support team looked at this account, to help*), without who and without the hour. `DATA_MAP.md` says the same,
  and the page of the console says beside the player that the family can read this

- From 2026-12-30-a, 11:12 UTC, 30 December, from the look at everything that protects a child: the page of a player does not show its **friendships** yet. A parent writes *somebody bothers my child*, and three of our texts promise that we end that on the same day, so whoever helps has to see with whom this player is friends: invented name and id (a link to that page), waiting or
  friends, since when, and which grown-up has said yes. One table in `support-table.ts`, one card on the page. What follows from it, a pause for a whole family and a line that stays when a friendship ends, comes with T-088
- From 2026-12-30-a, 11:45 UTC, 30 December, after somebody has looked at the whole server: **a list is many looks at once.** Opening one player is counted and stands in the log; give the two lists (players, orders) the same, before the first family comes:
  `Support.find` and `Support.orders` get the session. Everything except a whole id (our own pages ask with those, once per line) is looking around, an email address as well. Looking around takes ``limiter.take(`console:pages:${session.id}`, { max: 150, windowS: 3_600 })``, one budget for both lists, and writes one line an hour for each colleague and
  list: `list.players` or `list.orders`, target `players` or `orders`, never what was typed. The code of `open()` becomes a private `seen(staffId, action, target)`, used by all three. Not two `limits` with the same `by` on one route: they would share one counter. Words for both actions go into `apps/admin/src/lib/audit.ts`; line 55 of `door.test.ts` asks
  `/admin/api/me` then, because a list leaves a line now. Tried on a copy of your version of 11:24 UTC: all 154 tests of the console were green. `docs/SECURITY.md` 1 then says: opens at most 300 players and turns at most 150 pages an hour, and both stand in the log
- From the same look, two sentences for documents that are yours. `apps/server/README.md`, *Before the handler runs*: "A body has at most 16 KB on a public route and 256 KB with a session, unless `bodyLimit` says otherwise. Nobody reads it before the limits of the route. Whatever is above 16 KB shares a room (`http/bodies.ts`). A public route that takes more needs
  a limit by network. Texts with NUL or half a sign are refused (`http/texts.ts`); in the console the schemas have to clean them." `docs/SECURITY.md` 2, point 5: "Strangers may send 16 KB, large bodies share a limited room, and nobody reads a body before its sender may ask"
