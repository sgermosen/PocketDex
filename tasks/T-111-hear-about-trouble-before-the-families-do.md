---
id: T-111
title: Hear about mails, payments and jobs that hang before the families tell us
phase: 2
tier: sonnet
size: M
area: ops
status: taken
since: 2026-12-30 15:47
by: 2026-12-29-a
needs: [T-086]
files: [apps/server/src/db/migrations/009_trouble.sql (new), apps/server/src/jobs/runner.ts, apps/server/src/jobs/index.ts, apps/server/src/jobs/cleaning.ts, apps/server/src/services/outbox.ts, apps/server/src/services/settlement.ts, apps/server/src/cli/health.ts (new), apps/server/src/cli/index.ts, apps/server/test/jobs.test.ts, apps/server/test/cli.test.ts, apps/server/test/shop/settlement.test.ts, infra/check.sh, infra/test.sh, infra/README.md, docs/DEPLOYMENT.md, docs/legal/DATA_MAP.md]
verify: npx vitest run --project server jobs cli shop/settlement && sh -n infra/check.sh && sh -n infra/test.sh
parts: []
---

## Goal
The alarm of today only hears a machine that is dead. When a job has not run since Tuesday, when a family has paid and gets nothing, when the mail company has refused our letters for a day, everybody has to open the console to see it. Two people run this server beside their work.
The machine has to tell them by itself, once, in a sentence that says what to do. T-086 makes the health card of the console honest; this task brings it to the people.

## Read first
- `infra/check.sh` (all of it) and "Alarms" in `infra/README.md`. `docs/DEPLOYMENT.md` 6.3 (the two lines for `cron`) and 8
- `apps/server/src/jobs/runner.ts` and `services/outbox.ts` as T-086 has left them; `repair` in `services/settlement.ts`
- `apps/server/src/cli/reconcile.ts`: a small command that needs only the database, and its test in `test/cli.test.ts`

## What is there already
- `check.sh [STAGE]` prints one line per problem with `problem "…"`: container not healthy, `/healthz` silent, certificate below 10 days, disk above 85 %. All well → it calls `CHECK_PING_URL`; when the call stays away, the service behind it writes to us. `cron` runs it every five minutes
- Table `jobs(name, next_run, lease_until, last_run, last_ok, detail)`. A job is red when `run()` throws; the message becomes `detail`. From T-086: `status()` knows late jobs, `Outbox.waiting()`, and the job `mail` fails while a letter has waited for more than 30 minutes
- A letter that failed eight times within a day is deleted, only the log says `givenUp`. Then the job is green again although a family never got its link. A mistyped address fails in the same way as a mail company that is down: nodemailer says `code: 'EENVELOPE'` with `responseCode: 550`
- `settlement.repair()` (job `orders`, every five minutes) tries paid orders again and writes `orders.note`. It answers with a sentence even when none of them could be delivered. A delivery that Google does not hear about (`finished_at IS NULL`) is paid back by Google after three days
- `withDb(config, work)` in `cli/command.ts`. In production: `sh infra/stack.sh production exec -T server-1 game <command>`; on staging the service is called `server`

## Steps
1. **`009_trouble.sql`**: `mails.given_up_at BIGINT`, and `mails.sealed` may be NULL.
2. **Letters.** Refused for good (`EENVELOPE` with a `responseCode` from 500 on): delete at once, no second try, no trouble, log `refused: true`. Given up after the last try: `sealed = NULL, given_up_at = now` in place of `DELETE`; the content is gone as early as before, only the count stays, for three days (`removeExpired`).
   `sendDue` and `waiting()` skip these rows, `sealAgain` does so already. The job `mail` also fails with `2 letters were given up since yesterday: look at the mail company` (last 24 hours).
   **And no letter twice:** the job reserves ten letters for `LEASE_MS` = two minutes (`outbox.ts:14`), but one slow mail server may take a minute for each of them (15 + 15 + 30 seconds of patience in `mail/`). Then the second server takes the same letters. Renew the reservation before each letter, or make it as long as ten slow ones. Test: a mail server that needs 50 seconds for each letter, two senders, ten letters, ten arrive.
3. **Orders.** After its work `repair()` counts orders that are `paid` for more than an hour and have a player, and deliveries (`granted`, with a receipt) that the store has not heard about for a day. Any → it throws `1 paid order is not delivered: console, page Orders` or `… is not reported to the store`.
4. **`game health`** (`cli/health.ts`, `withDb`): one line per trouble, code 1; otherwise "All jobs are well", code 0. Trouble is a row with `last_ok = FALSE` (`job mail: …`), a row whose `next_run` is more than 30 minutes ago and that nobody holds (`job seeds has not run since 10 March 14:20 UTC`), and an empty table.
   So that a job with a new name does not alarm for ever: `JobRunner` deletes rows that it does not know and that are overdue by 20 minutes, at most every ten minutes. Two versions side by side do not mind: whoever knows the job puts it back.
5. **`check.sh`**
   - every line of `game health` in the first service whose name begins with `server` becomes a `problem`
   - **our promise of seven days**, production only: a container `server-…` that was created more than 8 days ago → `problem "the logs of server-1 are older than a week: the weekly line is missing in crontab -e"` (`docker inspect --format '{{.Created}}'`, `date -d`)
   - `infra/problems.log` (`*.log` is ignored by git): time and all lines, but only when they are others than last time, and "All well again". The newest 500 lines stay. Who gets up at seven has to see what was wrong at three
6. **`infra/test.sh`**, after "A family registers": `game health` is silent. Then set one row of `jobs` back by a day and hold it (`next_run`, `lease_until`), ask again, and it speaks.
7. **Documents.** `infra/README.md`: "Alarms" gets one row for each new sentence with its first step; "once a week" loses what the machine does now; row "No mails" says what red means. New row for once a week, because **the app sends us nothing when it crashes, and never will**: Play Console → *Android vitals*, App Store Connect → *Crashes*. The
   numbers come from people who agreed to that with the maker of their phone. Below 99.5 % → a task. `docs/DEPLOYMENT.md` 8, "A leak of data?": also take the weekly line out of the `crontab`, because it deletes the logs. DATA_MAP, "Letters that wait": the bare count three days.

## Easy to get wrong
- Our mail company may accept everything and send the refusal later as a letter to the sender. That is no trouble either, and nobody parses such letters
- The same sentences are read in the console, in `problems.log` and at night by a tired person: what is wrong, then where to look. No id of a player, no address, no text of the mail server
- `game health` runs beside a server with 768 MB for both: only the database, no `withServer`, which would also change the database of a version that is just being replaced
- `check.sh` runs while `deploy.sh` replaces the servers. `exec` in a container that is not there is already reported by the first check: do not report it twice
- Tell nobody outside what is wrong: `CHECK_PING_URL` is called without a text, as today
- An alarm that is wrong once a week is switched off in the third week. Let it run on staging for some days before you say done

## Done when
- [ ] Tests: a mail server that is down for a day, one mistyped address, an order that cannot be delivered (broken like in the test "delivers later what could not be delivered at once"), a store that does not answer, a job that died, a job with a new name. Each gives its sentence or its silence, and it goes away by itself when the trouble is over
- [ ] `sh infra/check.sh staging` names each trouble on a machine where you caused it on purpose; the lines stand in your page of the journal
- [ ] Every sentence of `check.sh` and of `game health` has a row in "Alarms"
- [ ] `npm run check` is green

**Seen from outside** (2026-12-29-a, T-167): `repair()` takes every order for itself now and ends with `Paid but not delivered: 1, the log names them. …` when a delivery broke in the middle, `findRefunds()` with `Refunds not looked through: apple, the log says why. …` when a store was silent and `Refunds not booked: 1, the log names them. …` when one broke. All three have a row under "When something is wrong" in `infra/README.md`, and so has `was not told about a delivery`, which needs an alarm most: after three days Google gives all that money back.
A silent store gets a minute in each run, and both lists are shuffled. So count the orders of step 3 in the database, not in the loops.
An order that the rules refuse still leaves the job green ("0 of 1 delivered later"), and so does a delivery that Google does not hear about. That is step 3.

## Where it stands
Not begun. It was only reserved, and given back on 30 December when the owner paused the work.
