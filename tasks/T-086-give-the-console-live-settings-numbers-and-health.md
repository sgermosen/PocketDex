---
id: T-086
title: Give the console the real live settings, numbers, downloads and health
phase: 1
tier: sonnet
size: M
area: admin
status: done
needs: [T-084]
files: [packages/content/src/live-check.ts (new), packages/content/src/index.ts, packages/content/test/live-check.test.ts (new), packages/content/test/mistakes.test.ts, packages/core/src/balance.ts, apps/admin/src/live/check.ts, apps/admin/src/live/config.ts, apps/admin/src/live/diff.ts, apps/admin/test/fake/handlers.ts, apps/server/src/services/live.ts, apps/server/src/services/live-schema.ts (new), apps/server/src/services/grant-schema.ts (new), apps/server/src/services/numbers.ts (new), apps/server/src/services/index.ts, apps/server/src/jobs/runner.ts, apps/server/src/jobs/index.ts, apps/server/src/services/outbox.ts, apps/server/src/routes/console-game.ts (new), apps/server/src/routes/public.ts, apps/server/src/routes/index.ts, apps/server/test/console/game.test.ts (new), apps/server/test/console/live-form.test.ts (new), apps/server/test/console/numbers.test.ts (new), apps/server/test/console/health.test.ts (new), apps/server/src/jobs/metrics.ts, apps/server/src/jobs/mail.ts (new), apps/server/src/lib/spans.ts (new), packages/content/src/live-gifts.ts (new), packages/content/src/languages.ts (new), apps/server/test/live.test.ts, apps/server/test/jobs.test.ts, apps/server/README.md, apps/admin/README.md, apps/server/src/jobs/cleaning.ts, apps/server/test/lib.test.ts, apps/admin/src/charts/day-chart.tsx, apps/admin/src/ui/texts.ts, apps/admin/test/charts.test.ts, packages/content/src/validate.ts, apps/admin/src/lib/objectives.ts, apps/admin/src/lib/grants.ts, apps/admin/src/parts/grant-editor.tsx, apps/admin/src/pages/live/objective-editor.tsx, apps/admin/src/pages/live/quests.tsx, apps/admin/src/pages/live/texts.ts, apps/admin/test/festival.test.ts, apps/server/test/shop/settlement.test.ts, docs/SECURITY.md, docs/DEPLOYMENT.md, docs/legal/DATA_MAP.md, docs/guides/ADD_A_FESTIVAL.md]
verify: npx vitest run --project content live-check && npx vitest run --project server console/ live jobs public && npx vitest run --project admin
parts: [routes/GET /admin/api/live, routes/PUT /admin/api/live, routes/GET /admin/api/metrics, routes/GET /admin/api/assets, routes/GET /admin/api/health]
---

## Goal
An editor plans a festival, everybody on the team sees how the game is doing, and whoever looks after the server sees at once when something stands still. The pages are finished. The server has all the data, but no routes for them, a weaker check of live settings than the page, and a health report that does not notice when a job has stopped.

## Read first
- `apps/admin/src/live/check.ts` and its test `apps/admin/test/check.test.ts`: the rules that only the page knows today
- `apps/server/src/services/live.ts` (`check`, `save`), `apps/server/src/jobs/runner.ts` (`status`), `apps/server/src/jobs/metrics.ts`, `apps/server/src/services/assets.ts` (`open`)
- `AdminMetrics` in `packages/core/src/api.ts`, `apps/admin/src/pages/overview/numbers.ts` and `overview/texts.ts`: what the numbers are called on the page
- `routes/console-team.ts` of T-084: how a route of the console looks

## What is there already
- From T-084: `services.staff.guard` for `access` (session `{ id, staffId, email, role }`, the role comes from `ADMIN_ACCESS`), limits by `session`, `services.audit.write(db, { staff }, action, target?, detail?)`, `colleague(world, role)` for tests, `access.test.ts` that finds your routes by itself
- From T-085: `grantSchema` in `services/grant-schema.ts` is finished: strict, whole numbers from 1 to `BALANCE.limits.grantMax`, and it stops compiling when core learns a kind or a field that it does not know. `routes/console-families.ts` has the newest routes of the console, `test/console/rubbish.test.ts` shows how every field gets rubbish and every limit its test. `routeUrl` sends `'` as `%27` since then
- `services.live`: `config`, `content`, `version`, `check(config)`, `save(config, savedBy)`. `save` refuses with `invalid` and `{ problems }`, or with `conflict` when somebody was quicker, tells all processes and all phones, and keeps every version in `live_config`
- `LiveStore.check` only builds the content and calls `validateContent`. **Not noticed today:** a multiplier of 9 (core then quietly makes a 4 of it), a festival without days, a bonus of 50, a festival with a share of wild creatures but no creature (nobody would appear anywhere), a globe whose creatures are all switched off, an announcement of any length
- `metrics_days`: one row a day, written every ten minutes for the days from tomorrow to eight days ago, for ever. `player_days`: each player and day, 90 days. `db.query` gives `BIGINT` and `NUMERIC` as numbers and `DATE` as `'YYYY-MM-DD'`. `utcDay`, `addDays` in `lib/clock.ts`
- `(await services.assets.open()).manifest`: the list of downloads, read again when a build has replaced it. The page compares it with the signed one of `GET /v1/assets/manifest`
- `services.jobs.status()`: reads the table `jobs`. `config.integrity.mode`, `config.store.providers`, `config.version`

## Steps
1. **One check for both sides.** Move `checkDraft` with everything that it needs from `apps/admin/src/live/` to `packages/content/src/live-check.ts` and export it from `packages/content/src/index.ts`: `checkLive(live, raw, now)` → `{ errors, warnings }` (type `LiveCheck`), `contentWithDraft`, `festivalsOf`, `offersOf`, `newProblems`, `windowProblem`, `isDay`, `isMonthDay`, `MULTIPLIER_NAMES`,
   `MULTIPLIER_LIMITS`, `BONUS_LIMITS`, `ANNOUNCEMENT_LIMITS`. The numbers of the first two limits go into `BALANCE.live` (`min`, `max` stay as they are). The package cannot use `plural` and `globeName` of the console: write these two lines plainly, the messages stay letter by letter. In the console `check.ts`, `config.ts` and `diff.ts` hand the moved names on (`export { checkLive as checkDraft, … } from '@game/content'`),
   so no page changes, and `check.test.ts` stays as it is. The pretend server calls `checkLive` instead of its `liveProblems`.
2. **Three new rules for `offers`**, for both sides, each with a test in `live-check.test.ts`:
   - an offer for buttons never contains `pass`, `creature` or `meet`: error. Otherwise one colleague alone could give everybody what T-085 lets only two people give together
   - every price is a whole number above 0, and a shipped offer for money keeps its shipped price: error "has another price than in the stores". The monthly limit of a family counts with our price, the store takes its own
   - a new offer for money: warning "has to exist in both stores first"
3. **The server uses it.** `LiveStore.check(config)` → `checkLive(config, rawContent, clock.now())`, errors first, inside the `try` that is there today (a wrong form throws). `save(config, savedBy, also?: (t: Tx, version: number) => Promise<void>)`: `also` runs in the transaction after the `INSERT`. The two parameters of today stay, many tests use them.
4. **The form**, `liveSchema` in `services/live-schema.ts`, `satisfies z.ZodType<LiveConfig>`: strict objects everywhere, so that a field from a newer console is refused and not lost; at most 60 festivals with 40 quests each, 200 offers, 20 announcements, 600 ids in each list, 100 switches with names like in `AddSwitch` (`/^[a-z][A-Za-z0-9]{2,40}$/`); texts at most 500 characters (the check
   knows the real lengths and says them in words); colours `#rrggbb`. `Grant` comes from `grantSchema` in `services/grant-schema.ts`, which T-085 needs too: whoever comes first writes it (`z.discriminatedUnion('type', …)` of strict objects). The usual limit of 256 KB for a body is enough.
5. **The routes**, area `consoleGameRoutes` in `routes/console-game.ts`, one line in `AREAS`:

   | Route | Answers | Says no |
   |---|---|---|
   | `GET live` | `live.config` | - |
   | `PUT live`, 30 an hour | what `save` returns. `savedBy` = `staffId`, never an address. In `also`: log `live.publish { version }`, target `live` | `invalid` with `problems`, `conflict` |
   | `GET metrics[?days]` | step 6 | `invalid`: `days` is a whole number from 1 to 400, 30 without it |
   | `GET assets` | the list | - |
   | `GET health` | step 7 | - |
6. **Numbers**, `AdminNumbers` in `services/numbers.ts` (field `numbers`), `of(days)`:
   - `days`: the last ones up to today (UTC), oldest first, without a gap (a missing day has zeros). **Not** tomorrow, although there is a row, and nothing before the first day on which anybody played or joined: the page takes "there are twice as many days" as "old enough to compare". `kilometres` with one digit behind the point
   - `totals`: `players` and `families` are counted now; `kilometres`, `purified`, `revenueCents` are the sums of all rows of `metrics_days`, so they never fall when a family leaves
   - `playedTogetherShare`: of all families that played on one of the last seven days (today is one of them), the part in which a grown-up and a child played **on the same day**, from `player_days` and `players`. Nobody played → 0
   - `topSpecies`: the ten highest sums of `species` over all rows. `rarity`: the same sums by the rarity of the creature, every rarity is there, also with 0. Ids that this version does not know are left out
7. **Health.** The question to the database in `GET /healthz` becomes a small function that both routes use. `jobs.status()` changes:
   - only jobs that this process knows (`this.jobs`): today a job that got a new name stays on the page for ever
   - a job is late when its last run is longer ago than `everyMs` plus 15 minutes (longer than the lease of a process that died) and nobody holds the lease: `ok: false`, detail `Is late: should run every 10 minutes`. A job without a run is "has not run yet", and late 15 minutes after the start of this process
   - the job `mail` always says "fine" today, even when the mail server refuses everything for a day, because `outbox.flush()` keeps its errors to itself. Give `Outbox` a `waiting()` → `{ count, since }` of mails with two or more attempts; when the oldest waits for more than 30 minutes, the job fails with `3 mails are waiting, the oldest for 2 hours`. No address, no error text of the mail server
8. **Tests** in `console/game.test.ts`:
   - what `GET` answers can always be sent back by `PUT`: shipped, after a change, and after a version in the table that lacks a newer field; version + 1, one line in the log, `saved_by` is an id
   - each mistake from "Not noticed today" → 400 with its problem, no new version, nothing in the log; an unknown field, a switch that is no yes or no → 400
   - two editors at the same moment: one 200, one 409, **one** line in the log
   - numbers with two families and four players on chosen days: gap, first day, tomorrow, different days for the two of a family, one family that is deleted afterwards
   - health: a job that is late, one that is not known, mails that wait (a mail server that refuses: `new Outbox(base, { send })`, see "mail" in `test/jobs.test.ts`)
   - `assets` shows the same version as the public list
9. **Documents.** `apps/admin/README.md`: where the check lives now. `apps/server/README.md`: `save` with `also`, `AdminNumbers`, what "late" means.

## Easy to get wrong
- `this.use(next)` only after the commit, as today: otherwise this process plays with settings that nobody else has
- Everything in the live settings is public (`GET /v1/live` needs no session): no names, no addresses, no plans that nobody should know yet
- A festival that is switched off still owes its rewards, so the check looks at it as well (`contentWithDraft`, not `contentWith`)
- **Seen by the attacker of T-103 (03:09 UTC, 30 December):** today none of the twelve festivals can be switched off, each is refused with five errors ("creature knotlight unknown festival home-lights"), because the check looks at the content without the festival. One server test switches off each of the twelve and switches it on again
- An announcement goes to children without anybody comparing it with the list of forbidden words. The console shows the words (`packages/content/src/words.ts`), the server does not refuse them yet: both languages, each with its own list
- `check.test.ts` compares whole sentences. If you have to change one, you have moved something wrongly
- `test/live.test.ts` sends an object in place of the list of offers and expects a problem, not a crash
- No number about one family and no names on this page: it is open for the lowest role

## Done when
- [x] The pages Overview, Live and Assets work in `npm run dev`; a festival that starts today is in the app within a minute
- [x] All mistakes are refused by the server with the same words that the page shows
- [x] The tests are green on both databases (`docker compose -f infra/compose.test.yml up -d --wait db`, then `TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:54319/postgres npx vitest run --project server console/ live jobs --maxWorkers=2`)
- [x] `npm run check` is green and the five routes are gone from `npm run status -- --details`

## Where it stands
Begun 30 December, 12:20 UTC, after everything named above was read. Order of work: the check in `packages/content` with its test, the console and its pretend server on top of it, then `LiveStore` with `liveSchema`, jobs and mails, numbers, the routes, the tests on both databases, the pages in a real browser, the documents.

- Works, tested in memory and on PostgreSQL: the check for both sides (`packages/content/src/live-check.ts`, `live-gifts.ts`), the console and its pretend server on top of it (`check.test.ts` unchanged and green), `LiveStore` with `also`, `liveSchema`, all five routes, what "late" means, the job `mail`, the sums of the day, `AdminNumbers`
- Seen in a real browser in front of the real server, 30 December, 13:00 UTC: Overview, Live and Assets, on an empty server and with the demo family. A festival published in the page was on the open phone
  of a signed-in family after 11 seconds, with its poster; a shipped festival that was switched off was gone from it after 31 (a notice for everybody goes out over half a minute). A guest has no open line and sees it when the app comes to the front again
- 54 lines spoiled on purpose, one after the other and only in memory: the shared check, the form, the routes, the numbers, the jobs and the letters. Two were not noticed at first (a creature that is met again on a day that was added up already, and a first day on which people only join); both have their test now
- Green on 30 December: `console/ live jobs public test/lib` with 390 tests on PostgreSQL (13:55 UTC), the whole walk through the console with its 22 parts (`npm run walk -w @game/admin`, 14:06), the verify command (14:08), and after the last change the console with 369 tests and the shared check with 69 (14:11)
- `npm run check` at 14:04 UTC: types, lint, recipes, content and backlog are green, and 7,142 tests. Four are red, and all four belong to tasks that others have in hand: `apps/mobile/test/ui/gestures.test.ts:96` (T-037, the flat globe is not in its list yet) and three of `tools/test/parade.test.ts` (T-265: `parade.mjs:197` reads the log of the
  kernel, and this machine has an old line about full memory in it). The five routes are there (84 of 84). `status -- --details` names them under "begun" until this task is done: that is why the last box is still open
- Missing: nothing of the nine steps. Known limits: a live change has one author, so an editor alone can still write any friendly nonsense to every family, and a second festival with a new id gives once more what the first one gave; one address that a mail server refuses for ever keeps `mail` red for up to 22 hours (T-111); a guest's phone asks for the live settings once an hour at most
- *Looked at by 2026-12-29-a* (another agent, who did not see how it was built), 30 December, from 14:20 UTC. Repelled on both databases: old, forged and changed requests, sessions of somebody else, of a colleague who was switched off and of a role that was lowered, ten editors at the same moment, rubbish in every field. On PostgreSQL also two servers with one table, three
  years of numbers with forty questions at once, and four families who leave while the sums are made. None of 33,705 texts makes the check slow. **Holes that were open, closed now, each with its tests:** an offer for one button without a limit gave a family 30,000 thread and level 14 in one evening; sixty festivals of the same day the same; 40 quests put 763 legends on one map; looks that families pay for were given away; a paid
  product could hold less than the stores promise; goals that nobody can ever reach; an id (`constructor`) that would have broken every poster; a job that takes the server down each time and looked fine for ever; a dialog that promised something false before a deletion
- The new rules and the runner were spoiled as well, 42 lines, one after the other and only in memory: seven were not noticed at first, all have their test now. The dialog *Review and publish*, the page of a festival and the question before a deletion were looked at with two festivals that give too much together, light and dark
- The last runs, 30 December: the verify command in memory (15:13 to 15:17 UTC, 95 + 398 + 369 tests), on PostgreSQL `console/ live jobs public` together with `shop/`, `play/sync` and `family-jar` (504 tests, 15:17), once more after others had changed jobs and pauses (448 tests, 15:44), and the walk through the console with all 22 parts (15:19)
- `npm run check` in its parts, because an unfinished file of somebody else stopped it at the types: lint, recipes, content and backlog are green, and 7,553 tests. Nine were red in six files, none of them from here. Five of these files were green when they ran again (T-307 was changing the orders and T-181 the bag, two had only run into their time limit on a busy machine). Left are
  `packages/creature-factory/test/vocabulary.test.ts` (T-233 has to run `npm run reference`) and the types of `apps/mobile/test/privacy-gate.test.ts:43`, where somebody is adding `POST /v1/auth/consent/renew` right now
- Still open, in **T-144**: these rules look at one version of the settings. Several versions after each other, or a festival that is switched off and on again, give the same small present once more; every version stands in the log. A quest that is added to a running festival does not reach whoever has its board already. And the check reads the whole version: once something is
  published, a release with a stricter rule can make an old festival block an emergency switch

Decided:
- **`translations` moves into `packages/content/src/languages.ts`**, and `index.ts` hands it on. The check names the other languages of the app, and an import back into `index.ts` would go in a circle, which the bundler of the phones complains about. Nothing of the check may run while the package is loaded: a phone loads it, too, and has no `Intl.DisplayNames`.
- **More rules for offers than the three of step 2**, because `finish.test.ts` holds the charter (E1, E2, E8) for shipped offers only and nobody held it for typed ones: for buttons no named seed (a creature comes out of it, `needsSecondPerson` calls it large), nothing that is left to luck (`seed`, `memory`), no buttons for buttons; for money only looks, the pass, `ride` and `gate`. No shipped offer is touched by it.
- **Quests of a changed festival have the same hole as offers**, so they give at most what one person may give alone (`BALANCE.support`), looks, and creatures of this very festival to meet or to grow. No pass, no creature that simply joins, no pot. They have to be marked as quests of their festival: with another `tier` they would fill the button card.
  The limit counts for **all quests of a festival together**, because each of the twelve shipped ones stays below it as well (460 buttons, 8 things). The same limit holds for what one offer contains: for one button it would be a present.
- **Two entries with one id, and an offer without contents, are refused**: the page shows the first of two, the game plays the second one.
- **Texts lose what nobody sees before the check looks at them**, so that a forbidden word cannot hide behind a sign without a width. Emoji stay whole.
- **Every list of words has its say about every typed text**, not only about announcements: the texts exist once, and families who play in Spanish read them, too. Measured before: the Spanish list refuses none of the 3,621 shipped English texts and none of the 1,721 of the app, and the English one no Spanish text. In news the words about secrets count as well: they are written for grown-ups (T-163), and a child reads along.
- **No web address, no mail address and no telephone number in any typed text.** One stolen log-in of an editor would otherwise lead every family to a stranger. The rule refuses nothing in the 24,496 strings of the content. A telephone number has nine digits or more, because a day such as 10/03/2027 has eight.
- **A festival that is switched off may keep its share of wild creatures although nobody is left to come.** Whoever has to take out a festival and all its creatures in an emergency would otherwise be refused.
  Every switch of "Emergency switches" in `docs/DEPLOYMENT.md` that lives in the live settings has a test.
- **Who changes no festival and no offer does not wait for the content check** (`checkLive`): it reads all 368 creatures again and takes a tenth of a second, with every key that somebody types into a piece of news.
- **The form of a festival offers only what can be published**: not the goals that run out one day (album pages, Glow-Ups, Cheer-Offs), and not the rewards for which two people have to agree (a creature that joins, a dream pot, the Keeper Pass). It offered them, and the check refused every one of them.
- **An empty chart says why** ("The first whole day is not over yet.", `charts/day-chart.tsx`): on the first day of the game seven cards of the overview were white, and that looks broken.
- **Sums of a day never become less** (`GREATEST` in `jobs/metrics.ts`): step 6 believes they do not fall when a family leaves, but the job took the days of the last week down again within ten minutes. Money can still go down, when a store pays back.
- **A second job, `old metrics`, looks once a day at all older days that `player_days` still has** (to 90 days ago). That answers the note below: a phone may come back after any time without a network. It also takes late refunds out of the money of their day, which nobody did after the eighth day.
- **`mail` turns red after 30 minutes also for a single letter** that a mail server refuses for ever, for example to an address with a slip in it. It is red until the letter is given up, about 22 hours later. Step 7 wants it so, and T-111 builds on it.

Decided by the second pair of eyes:
- **What one person may give alone counts for everything that is new on one day**, not for each entry by itself. An offer for buttons that is not on the shipped terms needs a limit, and all of them together stay below `BALANCE.support` on one day. Changed festivals that share a day stay below it together, because one walk counts for all of them. As shipped is: the same days, the same deed, the
  same rewards. That takes no room, somebody has weighed it. Festivals that are switched off and offers that are hidden take none either: every version is checked as a whole, so they are counted when somebody brings them back.
- **What has no amount is counted as well.** A look counts like a thing. A festival gives each of its own creatures once, to meet or in a seed. A dream pot is sold on the shipped terms only: one too many turns into 100 buttons, and then it would be buttons for fewer buttons.
- **A look that families pay for is neither given away nor sold for buttons, and a paid product never holds less than the stores promise.** More is fine. Both would cheat those who have paid.
- **Goals that nobody can reach are refused** (an unknown globe, a combination that no creature has: the form could produce it), and so are an offer for an unknown festival and an id that programs use themselves. All of it is in `validate.ts`, so it holds for shipped content, too.
- **The question before a deletion says what gets lost**: presents of a running festival that nobody has collected. Switched off, it hands them over by itself.
- **A job that was cut off is red until a run comes to its end** (`jobs/runner.ts`). One that takes its process down begins in time after every restart, so it is never late, and the page went on showing the last run that went well.

**Seen from outside** (2026-12-30-a, 08:08 UTC, review of the rules): commands that are older than seven days count now when they cannot have been played before (`services/guard.ts`, a holiday without network). So `player_days` may change later than eight days afterwards, and `metrics_days` is rewritten only for tomorrow to eight days ago.
Let whoever writes an old day say which days have changed, or let the job look at a month once a day.

**Seen from outside** (2026-12-30-a, 13:21 UTC): `apps/server/test/console/health.test.ts:136` is red by chance, twice today (last in run 52756520671). The log must not contain `550`, but every line of it has a time in milliseconds and a request number, and one of them now and then has these three digits in it (`"time":1798636550189`). `/rose|otto|example\.com|550 no|mailbox/` says the same
about the answer of the mail server and is never red by chance. **Repaired** at 13:40 UTC: the error of that pretend mail server has no number any more.

**Seen from outside** (2026-12-29-a, 15:08 UTC, [T-181](T-181-decide-whether-a-key-opens-a-gate-on-a-dry-day.md)): a Lantern Key is never sold for money any more, because it opens a gate on a dry day as well. So the decision above is one word shorter: for money only looks, the pass and `ride`, no `gate`. Changed for it in your files, and **nothing is left for you to do**: `validate.ts` refuses a key for money,
so the rule holds for what is shipped as well; `live-gifts.ts` leaves the word to it (`isSaid`) and its own sentence ends with "only looks, the Keeper Pass and Cloud Rides are sold"; the two sentences about `sellShortcuts` in `apps/admin/src/pages/live/texts.ts`; in `live-check.test.ts` a test for the key, and "for money never gives less than the stores promise" takes "one of several things is
missing" from the Keeper Pass now, because the Rainy-Day Pack holds only one thing.
