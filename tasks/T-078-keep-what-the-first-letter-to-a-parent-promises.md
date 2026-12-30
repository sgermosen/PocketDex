---
id: T-078
title: Keep what the first letter to a parent promises
phase: 2
tier: sonnet
size: M
area: server
status: taken
since: 2026-12-29 23:26
by: 2026-12-29-a
needs: []
files: [apps/server/src/services/consent-versions.ts (new), apps/server/src/routes/family.ts, apps/server/src/config.ts, apps/server/src/services/accounts.ts, apps/server/src/services/farewell.ts, apps/server/src/services/letters.ts, apps/server/src/mail/texts.ts, apps/server/src/mail/templates.ts, apps/server/src/services/export.ts, apps/server/src/jobs/index.ts, apps/server/src/db/migrations/005_unconfirmed.sql (new), apps/server/src/cli/seed-demo.ts, apps/server/test/accounts/consent.test.ts (new), apps/server/test/accounts/unconfirmed.test.ts (new), apps/server/test/accounts/register.test.ts, apps/server/test/support/during.ts (new), apps/server/test/support/phone.ts, apps/server/test/accounts/leaving.test.ts, apps/server/test/accounts/limits.test.ts, apps/server/test/support/world.ts, apps/server/test/config.test.ts, apps/server/test/jobs.test.ts, apps/server/test/lib.test.ts, e2e/support/family.ts, .env.example, infra/compose.production.yml, infra/stack.sh, infra/setup.sh, infra/pages.mjs, infra/backup/backup.sh, infra/backup/forget.sql, infra/README.md, apps/server/README.md, docs/SECURITY.md, tools/legal-texts.mjs, tools/test/legal-texts.test.ts, docs/COMPLIANCE.md, docs/DEPLOYMENT.md, docs/legal/DATA_MAP.md, docs/legal/README.md, docs/legal/RELEASE_CHECKLIST.md]
verify: npx vitest run --project server accounts/ jobs config mail && npm run e2e -- family-phones
parts: []
---

## Goal
Parents read a letter before we store anything about their child (`docs/legal/en/parental-consent.md`, text 1). Four of its promises are not kept yet: that it says who we are, that an address nobody confirms is gone after 14 days, that a consent belongs to a text which really exists, and that we say when a deletion is done.
Without them the store pages must not open (gaps G3, G20 and G21 in `docs/COMPLIANCE.md`, all "B"). The second letter, a day after the yes, is T-079.

## Read first
- `docs/legal/en/parental-consent.md` text 1. `docs/legal/README.md` sections 3 and 4 (values of the operator, versions). `docs/legal/RELEASE_CHECKLIST.md` 3.3, 3.6, 3.8.
- `apps/server/README.md`: "Change a player", "Database". `apps/server/src/services/farewell.ts`: `deleteDue`, `eraseFamily`, `erasePlayer`. `apps/server/src/services/accounts.ts`: `sendVerification`, `verifyEmail`, `account`.
- `VerifyFacts` in `apps/server/src/mail/texts.ts`, and its test "tell parents everything before they say yes" in `apps/server/test/adapters/mail.test.ts`.

## What is there already
- The words of the first letter are complete. `verifyEmailMail(who, { link, hours, forgetAfterDays?, operator? })` prints the two sentences only when it gets the facts. **`sendVerification` passes neither.**
- `consents(player_id, version, given_by, at)`. `POST /v1/family/kids` takes any word that fits `/^[\w.-]{1,40}$/`. The app sends `LEGAL[language]['parental-consent'].version`, which is the date in the head of the text, now `2026-12-24`.
- `config.emailVerification`: `optional` in development and tests, always `required` on a public server. Without a confirmed address nobody can add a child, invite, buy or make friends (`needVerified`).
- `deleteDue()` erases whoever has waited 14 days: alone → the family, otherwise only this one. A migration with a lower number may arrive later than one with a higher number.
- `letter<D>({ en, es })` in `letters.ts` makes a short letter without a button. `outbox.add(t, mail)` sends it after the commit; the row is encrypted and gone when it was sent.
- Names, address and phone of the operator exist only in `infra/operator.env`, which git ignores and `node infra/pages.mjs` creates.

## Steps
1. **Only real texts count (G20).** `consent-versions.ts`: `export const CONSENT_VERSIONS = ['2026-12-24'] as const`, newest first, with the comment: an older text stays in the list as long as phones that show it may add children; the row keeps the version that the parent has read. In `routes/family.ts`: `consentVersion: z.enum(CONSENT_VERSIONS)` (the answer to others is
   `invalid`). `consent.test.ts` reads the head of `docs/legal/en/parental-consent.md` and `es/parental-consent.md`: both versions are `CONSENT_VERSIONS[0]`.
   Everybody who sends an invented one today: `seed-demo.ts` (`demo`, twice), `support/world.ts` (`2027-01`), `limits.test.ts` (`1`), `leaving.test.ts` (expects `2027-01`), and `e2e/support/family.ts` (`test`): that one takes `LEGAL.en['parental-consent'].version` from `apps/mobile/src/generated/legal.ts`, so the browser tests send what the app sends.
2. **Who we are.** Settings `OPERATOR_NAME`, `OPERATOR_ADDRESS`, `OPERATOR_PHONE`, `PRIVACY_EMAIL`, all optional → `config.operator: string | null`, joined with a comma when all four are there. `productionProblems` names each missing one and says *"Fill in infra/operator.env: `node infra/pages.mjs` creates it"*. Explain them in `.env.example` (a test wants every setting
   there). `infra/compose.production.yml`: the four under `environment` of `x-server`, as `${OPERATOR_NAME:-}` and so on. `infra/stack.sh`: when `operator.env` exists, `--env-file operator.env` **before** the one of the stage. `infra/setup.sh`: a `note` when they are missing in production. Then `docs/DEPLOYMENT.md` 6.4 and the last sentences of section 3 in `docs/legal/README.md`.
3. **14 days (G3).** `005_unconfirmed.sql`: `accounts.verify_sent_at BIGINT` (when the last letter to an unconfirmed address was sent; `asked_on` of T-080 is something else), filled with `created_at` where `verified_at IS NULL`, with an index for those rows. `sendVerification` sets it; `verifyEmail` sets it back to NULL. While `emailVerification` is `required`, the letter gets
   `forgetAfterDays: UNCONFIRMED_DAYS` (14, exported from `farewell.ts`), and always `config.operator` when there is one.
   `farewell.forgetUnconfirmed()`: accounts with `verified_at IS NULL AND verify_sent_at <= now - 14 days`, at most 200, each in its own transaction with a second look after the lock of the family, erased exactly like in `deleteDue` (pull that part out, do not copy it). **No letter**: *"and do not write again"*. A job `unconfirmed` every hour; when nobody has to confirm it does nothing.
4. **Done (G21).** `goneMail = letter<{ family: boolean }>` and `deleteDue` sends it: read the address before the erasure, add the letter after it, in the same transaction.
   *"Everything is deleted. We have deleted your family account today: profiles, creatures, albums and this address. The encrypted safety copies forget it within 14 days. Bills stay as long as the tax law wants, without any link to you. You are welcome at any time."* `family: false`: *"your own access"* and *"The others in your family keep everything."* Spanish in the
   voice of the letters beside it. Not after `forgetUnconfirmed`, and not after `deleteInactive`: they were asked a month before, and an unused address stays quiet.
5. Export: `account.confirmationSentAt`. DATA_MAP: line for `verify_sent_at` in table A, the row *"Address never confirmed"* in section 6 becomes true. COMPLIANCE: G20 and G21 done, G3 only lacks the second letter, rows 3 and 6 of the table in section 4.1. Checklist: 3.3, 3.6 and 3.8 name their test.
6. **Tests** with `startWorld({ env: { EMAIL_VERIFICATION: 'required' } })` and `world.clock.advance`: gone after 14 days and not an hour before, the address is free again; a new letter on day 13 gives 14 new days and says so; confirmed on day 13 → stays, also after a year; the second, unconfirmed grown-up goes alone; no letter at all; twice at the same moment.
   `goneMail` in both languages for the last and for one of two grown-ups. An old version, an invented one, the real one. With `optional`: nothing is deleted.

## Easy to get wrong
- **`infra/operator.env` also has a line `MAIL_PROVIDER`: the name of a company. The server has a setting with the same name (`smtp`).** Hand over the four values one by one, never the whole file with `env_file`.
- **An address such as `Calle 5 #12` is cut at the `#`** by Node and by Docker, in the letters and in the legal texts, without a word. Only quotes help: `OPERATOR_ADDRESS="Calle 5 #12, 68000 Oaxaca"`. Write that into the first line that `infra/pages.mjs` puts into a new `operator.env`, and let `config.test.ts` read such a value.
- This job deletes families. The condition stands in the SQL **and** is checked again after the lock: somebody can open the link in this very second.
- `verify_sent_at`, not `created_at`: the letter says *"after 14 days"*, and a second letter on day 13 must not lie.
- Never write an address into a log or into the result text of a job. Numbers only.
- The phone of a forgotten account keeps its game (`expired`). It plays on with T-068: open the store pages only when both are done.
- `docs/legal` itself is not changed here: the server follows the text, not the other way round.

## Done when
- [x] Checklist 3.3, 3.6 and 3.8 can be ticked with a test each.
- [x] A production server without the name of its operator does not start and says why.
- [x] The page *letter* of T-072, if it is there, says it as well, in both languages: *"If nobody opens the link, we forget the address after 14 days."*
- [x] Somebody else has read `forgetUnconfirmed` and tried to delete a confirmed family with it.
- [ ] `npm run check` is green.

## Seen on GitHub
- Run 52661397443 (commit `a2a0556`, 02:16 UTC), red once: `apps/server/test/accounts/unconfirmed.test.ts`, "a link that is opened after the job has looked still saves the family": *"2 families and 0 single accounts forgotten"* instead of 1. Either the hook `meanwhile` came too late there, or a family can really be lost
  although its link was opened in that second. Their machines are faster than ours, so play it fifty times in a row (`--repeats` does not exist in Vitest: a loop around `it`) on both databases before you call it a fault of the test
- **Answer (attack, 30 December):** no family was lost. In that commit the test waited for a query with `LIMIT 200`, and the code had just learned `LIMIT 10000`. So nobody opened the link at all, and both families were forgotten, as
  they should be. Now the test waits for words that stay and says so when the link was not opened

## Seen from outside
- 30 December, 04:12, by the second pair of eyes of T-069: the English texts in `docs/legal/en` have straight quotation marks and apostrophes (`"This is an adult."`, `{nickname}'s`; `privacy-notice.md` lines 15, 41, 42, 44, 49, 67, 78, 128, 152, 153, `parental-consent.md` 16, `terms-of-use.md` 100). The game writes “ ” and ’
  everywhere, and the title of the consent shows it. The Spanish ones are right. Either in the texts or once in `tools/legal-texts.mjs`, not in the app

## Where it stands
**Being attacked since 30 December 03:15 by 2026-12-29-a (somebody else than the builder).** Repaired so far, each with a test: a letter named the day in London, not the day where the family lives; an address that nobody
has confirmed could get 97 letters a day; two parents who leave together were told the opposite of what happens; the letter to a known address named a button that does not exist; a letter that could not be counted was
missing without a word. Decisions about these below, marked *(attack)*. Tried for real: three storms and fifty times the case of GitHub on a real PostgreSQL, nobody with a confirmed address was lost.
Then 30 lines were broken one after the other in a copy: a test notices each of them (the locks only on a real PostgreSQL). A real backup was restored twice, with and without `forget`: nobody came back who had left, nobody was lost who had
confirmed. A server was killed eight times in the middle of both jobs: no half family, and each of 200 letters arrived. An hour after the end nothing leads to the family any more, except for the number of the phone (60 days,
DATA_MAP). `accounts/ jobs config mail`: 200 of 200 on both databases; all tests of the server: 980 of 980; `e2e/family-phones`: green.
Next step: read the tests of the other projects (they run right now), then `npm run tasks -- done T-078`.

**Works:** all six steps, with tests. Tried by hand: `setup.sh`, `stack.sh` and `pages.mjs` in a copy with the real parser of
`docker compose`; `main.ts` in production mode without the four settings (names each one and stops); `backup.sh run`, `restore`, `forget` with real psql and age; 24 rounds in which 16 families confirm,
log in, leave, play and export in the very second in which three jobs erase them (PostgreSQL): nobody who was told "confirmed" was gone, no error 500. Then each of 27 requests of the app while the deletion
of its family is written, but not yet committed: one was left that answered 500, see *Missing*.
**Checked on 30 December:** all tests of the server in memory (850, one red: a measurement of time in `test/lib.test.ts`, repaired since) and on a real PostgreSQL (851, two red: `live-line/tables.test.ts` of
T-083), the other projects (3,516), `e2e/family-phones`, looks, content and backlog; the races of this task six times in a row on PostgreSQL. `npm run check` is red only in files of others: types in
`apps/mobile/test/ui/legal.test.ts` (T-069) and `e2e/outside.spec.ts` (T-066), format in `SpeciesScreen.tsx` (T-040). So the last box is still open.
**Missing:** nothing of this task. `pairCode` in `families.ts` locks the family first now (T-082), so the code for the phone of a child no longer ends with an error 500 in that second.

Decisions, each with its reason:

- **The second look locks the row of the account** (`FOR UPDATE`), not only the family: `verifyEmail`, `reset` and `keep` change the account without the lock of the family. Tried out: without it three
  tests fail on a real PostgreSQL (never in memory), and a family that has just been told "confirmed" is gone.
- **Two marks have to agree** before anything is erased: `verified_at IS NULL` and a `verify_sent_at` that is old enough. So there is no `COALESCE(verify_sent_at, created_at)` for accounts that the version
  before opens during an update; no such version was ever in production.
- **A restored backup** would make families unconfirmed that have opened the link since, and this job would delete them within the hour. So `forget` also brings `verified_at` and `verify_sent_at` from the
  live database, and without one `restore` lets the 14 days begin again. Without one nobody knows either who has chosen "Keep my account" in the hours since: these families go on the old day, and `infra/README.md` says so *(attack)*.
- **One run erases up to 10,000 accounts, not 200:** a network may register 100 in an hour, so three of them were enough to make every address stay longer than the letter says. Measured on PostgreSQL: 10,000 in
  24 seconds. The same number holds for deletions that somebody has asked for and for families who do not play any more. It needs the index that T-106 brings as soon as there are many orders.
- **One account that cannot be erased does not keep the others:** the job goes on, erases the rest and then ends red. A letter now needs the address, so a missing data key could have stopped all deletions.
- **`sendVerification` changes the account first** and sends nothing when no unconfirmed account is left. A login or an export in the same second ends with `credentials` or `notFound`, and a link for a new
  password is not written any more. All of them were errors before (500, or a false alarm in the log).
- **`reset` clears `verify_sent_at` as well:** a new password also confirms the address.
- **Somebody unconfirmed who has asked for the deletion belongs to `deleteDue`, not to `forgetUnconfirmed`:** the letter of the deletion names a later day and says *"until then you can change your mind"*.
  "Keep my account" then sends a new link with 14 new days, otherwise the answer would be a silent deletion within the hour.
- **"The others keep everything" counts only grown-ups with a confirmed address** (where that is required): the letter to a parent who leaves must not promise it when the second one is forgotten before.
- **What stays of that:** when the last confirmed parent goes while a second one still has days left, only the own part is erased, although the first letter said "everything". The children keep their things
  for the rest of those 14 days, because deleting them under a grown-up who is really there could never be repaired, and the last letter says what has happened. Whether that grown-up counts is question L17.
- **No letter for `delete_after = 0`:** `infra/backup/forget.sql` marks with it who had left before a backup was restored. They got their letter, or were told that we do not write again.
- **The receipts of a grown-up who leaves alone are erased, too** (`orders.receipt_enc`): the letter says "without any link to you", and until now only the last one took them along.
- **Letters that an account can cause again and again are limited** to four an hour and eight a day (first letter, deletion), because its address may be a stranger's who was promised that we do not write
  again. Not the letter for a new password of a confirmed address: a stranger could use up the eight, and the owner would wait until tomorrow.
- **Until somebody confirms the address, a link for a new password comes out of the same eight a day as the link that confirms** *(attack)*. Measured before: 97 letters a day to a stranger, 72 of them for a new password.
  Nobody can lock the owner out with that, because every one of these letters lets the owner in. Whoever asks hears nothing of it: another answer would tell that there is an account. The letter about a deletion keeps its own
  eight, so that no other letter can stand in the way of leaving.
- **"Keep my account" sends a new link only when the last one does not work any more** *(attack)*: changing one's mind eight times a day was eight letters more. As long as the link works, at least 11 of the 14 days are left.
- **What stays:** with a new first letter every 13 days an account with the address of a stranger stays, too. Ending that needs a limit for the number of letters, and it would take the game from honest families whose letter
  hides among the advertising.
- **A letter names the day where its reader lives** *(attack)*, from the time zone of the last command (`guard.tz`, stored anyway). In UTC it named the next day to whoever asked in the evening in America: *"until then you can
  change your mind"*, but everything was gone the evening before, and the app showed the right day. `mailDay` in `mail/texts.ts` is the one place for it.
- **When two leave together, who asked first goes first, and the last letter to this one says nothing about the others** *(attack)*. Before, the one who was told "your access" read "Everything is deleted", and the one who was told
  "everything" read "The others in your family keep everything", a minute before the rest was gone, too. It also says nothing about them when the only other grown-up has not confirmed the address: we may forget that one, and
  the children with them, a few days later.
- **A letter that could not be counted is an error in the log** *(attack)*: a broken database used to look like "enough letters for today", and the link for a new password was missing without a word.
- **An example such as `privacy@example.com` does not count** in production, as in `infra/pages.mjs`. `setup.sh`, `pages.mjs` and `npm run legal -- --release` also name a value with a `#` and no quotes.
