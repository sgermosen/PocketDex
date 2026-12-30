---
id: T-084
title: Let colleagues into the console, each with an own account and a one-time code
phase: 1
tier: opus
size: L
area: admin
status: taken
since: 2026-12-29 23:26
by: 2026-12-29-a
needs: []
files: [packages/core/src/routes.ts, apps/server/src/http/route.ts, apps/server/src/services/staff.ts (new), apps/server/src/services/staff-door.ts (new), apps/server/src/services/staff-table.ts (new), apps/server/src/services/audit.ts (new), apps/server/src/services/index.ts, apps/server/src/routes/console-team.ts (new), apps/server/src/routes/index.ts, apps/server/src/db/migrations/020_staff.sql (new), apps/server/src/jobs/cleaning.ts, apps/server/src/jobs/keys.ts, apps/server/src/lib/crypto.ts, apps/server/src/cli/create-admin.ts, apps/server/test/support/staff.ts (new), apps/server/test/support/waiting.ts (new), apps/server/test/support/phone.ts, apps/server/test/console/access.test.ts (new), apps/server/test/console/door.test.ts (new), apps/server/test/console/team.test.ts (new), apps/server/test/console/guesses.test.ts (new), apps/server/test/console/audit.test.ts (new), apps/server/test/console/attacks.test.ts (new), apps/server/test/console/storm.test.ts (new), apps/server/test/console/support.ts (new), apps/server/test/jobs.test.ts, apps/admin/src/pages/staff/edit-dialog.tsx, apps/admin/src/pages/staff/add-dialog.tsx, apps/admin/src/pages/staff/one-time-password.tsx (new), apps/admin/src/pages/staff/texts.ts, apps/admin/src/pages/sign-in/first-visit.tsx, apps/admin/src/pages/sign-in/link-app.tsx, apps/admin/src/pages/sign-in/texts.ts, apps/admin/src/lib/audit.ts, apps/admin/test/fake/handlers.ts, apps/admin/test/fake-server.test.ts, apps/admin/test/walk/flows-basics.cjs, apps/admin/test/walk/flows-game.cjs, apps/server/README.md, docs/DEPLOYMENT.md, docs/MASTER_PLAN.md, docs/legal/DATA_MAP.md]
verify: npx vitest run --project server console/ cli jobs && npx vitest run --project admin
parts: [routes/POST /admin/api/login, routes/POST /admin/api/logout, routes/GET /admin/api/me, routes/POST /admin/api/otp/setup, routes/POST /admin/api/otp/confirm, routes/GET /admin/api/audit, routes/GET /admin/api/staff, routes/POST /admin/api/staff, routes/PATCH /admin/api/staff/:id, routes/POST /admin/api/password]
---

## Goal
The console is finished, but only a pretend server answers it. This task gives the real server the people behind it: accounts, sessions, one-time codes, roles, and a log of who did what. T-085 (families) and T-086 (live settings, numbers) stand on the guard and the
log that you build here, so both have to be right the first time.

## Read first
- `apps/admin/test/fake/handlers.ts` and `apps/admin/test/fake/guard.ts`: the behaviour that the console expects, reply by reply. `apps/admin/src/pages/sign-in/first-visit.tsx`, `apps/admin/src/pages/staff/texts.ts`: what it promises to people
- `packages/core/src/routes.ts` from "admin console" on, `ADMIN_ACCESS` and `adminMay`; `packages/core/src/api.ts` from `AdminRole` on
- `apps/server/src/services/sessions.ts` (`create`, `authenticate`) and `services/accounts.ts` (`login`, `needPassword`): the same work for families
- `apps/server/README.md`: "Add a route", "Database", "A new area must not forget"

## What is there already
- `checkSignature(signed, secret, now)`, `takeNonce(db, sessionId, signed)` (`http/signature.ts`; the table `nonces` has no foreign key, so console sessions may use it). `randomToken()`, `tokenHash(token)`, `vault.seal/open(text, context)`, `lookup.hash(kind, value)`: new kinds go into its type
- `lib/codes.ts`: `newOtpSecret()`, `otpUri(secret, issuer, account)`, `checkOtp(secret, typed, now, lastStep)` → the step that fits, or null; `newCode(10)`, `cleanCode(typed)`. `lib/passwords.ts`: `passwords.hash`, `passwords.verify(typed, stored | null)` (the same work when there is nobody), `passwordProblem(password, email)`
- `attempts.guess(limits, attempt)`: only wrong guesses stay counted; `attempts.clear(key)`. `normalEmail(typed)` in `services/accounts.ts`. Schemas `email`, `givenPassword`, `newPassword` in `routes/schemas.ts`
- `Services.staff?: StaffAccounts` with `add(person, by)` → `{ oneTimePassword }`. The command `create-admin` calls it and says "no accounts" while it is missing
- **A trap in `http/route.ts`:** for a guard of your own, `limits` by `session` or `family` find no key and are skipped without a word, and the general limit per session is missing as well

## Steps
1. **The guard.** `Guard<S extends { id: string }> = (signed, network, route: RouteId) => Promise<S>`: the helper hands over the id of the route, so the role always comes from `ADMIN_ACCESS` and nobody can copy a wrong one. After the guard take `all:session:<id>` with `GENERAL.session`; limits by `session` use this `id`; limits by `family` or `device` beside a guard throw
   when the route is registered.
2. **`020_staff.sql`**
   - `staff(id UUID PK, email_hash TEXT UNIQUE, email_enc, role TEXT CHECK (the four), password_hash, must_change BOOLEAN DEFAULT TRUE, password_until BIGINT, otp_enc, otp_new_enc, otp_step BIGINT DEFAULT 0, recovery TEXT[] DEFAULT '{}', disabled BOOLEAN DEFAULT FALSE, created_at BIGINT)`
   - `staff_sessions(id UUID PK, token_hash TEXT UNIQUE, secret_enc, staff_id UUID → staff CASCADE, created_at, expires_at)`, index on `staff_id`
   - `audit(id BIGINT IDENTITY PK, at BIGINT, staff_id UUID → staff, actor TEXT, action TEXT, target TEXT, detail JSONB)`. `actor` only when nobody of the team did it, for example `command line`. Append-only with an own trigger function like `ledger_is_append_only` in `002_game.sql` (its message speaks of the ledger)
   - `email_enc`, `otp_enc`, `otp_new_enc`, `secret_enc` into `SEALED_COLUMNS` (`jobs/keys.ts`), each with an own context. **An address of a colleague stands nowhere else:** the log keeps ids, also in `detail`
3. **`AuditLog`** (`services/audit.ts`, field `audit` of `Services`): `write(db, who: { staff: string } | { name: string }, action, target?, detail?)` and `page(cursor?)` → `Page<AuditRow>`, 25 rows, newest first, `cursor` = the last id. Reading puts the address in for `staff_id` and for a `requestedBy` inside `detail`. The actions are the keys of `ACTIONS` in
   `apps/admin/src/lib/audit.ts`.
4. **`Staff`** (`services/staff.ts`, field `staff` of `Services`, no longer optional; `addOwner` in `create-admin.ts` then takes `{ staff?: StaffAccounts }`, so its test stays as it is). `staff.guard` is what the routes of the console write behind `access`; its session is `StaffSession { id, staffId, email, role }`:

   | Route | What happens | Says no | Log |
   |---|---|---|---|
   | `POST login`, `public`, 60 in 15 minutes per network | see step 5 | `credentials`, `slowDown` | `login`, `login.failed` |
   | `POST logout` | this session ends | - | `logout` |
   | `GET me` | from the row, not from the session | - | - |
   | `POST otp/setup` | new secret into `otp_new_enc`, `otpUri(secret, brand.game + ' Console', email)` (`brand.json`, as in `services/letters.ts`). Every call replaces the last one; the old app works until the next step | - | - |
   | `POST otp/confirm` | `checkOtp` against the new secret. Then it moves to `otp_enc` (sealed again, other context), ten recovery codes `XXXXX-XXXXX`, stored as hashes, shown once | `code`, 10 wrong in 15 minutes | `otp.linked` |
   | `POST password` | `must_change` off, `password_until` empty, all other sessions of this person end | `credentials` (6 in 15 minutes), `weakPassword`, also for the same one again while `must_change` | `password.changed` |
   | `GET staff` | everybody, oldest first, also who is switched off | - | - |
   | `POST staff` | one-time password `randomToken(12)`, good for seven days | `emailTaken` | `staff.create { role }`, target its id |
   | `PATCH staff/:id` | see step 6 | `notFound`, `forbidden` for the own account, `conflict` | `staff.change` with the body |
   | `GET audit` | step 3 | - | - |

   Order in `staff.guard`: token → row of session and person (switched off, too old → `session`) → signature → nonce → limit → **first steps** (`must_change`, or no app: then only `me`, `logout`, `password`, `otp/setup`, `otp/confirm`, otherwise `new HttpError(403, 'forbidden', 'Finish the first steps of your account')`) → `adminMay` → `forbidden`.
   Only `APP_ENV=development` lets people in without an app: the page has a button "Skip" there. Whoever has linked one needs it everywhere.
5. **Log-in.** Normal form of the address; limits `staff:here:<hash>:<network>` 5 in 15 minutes, `staff:any:<hash>` 20 in an hour, both in one `attempts.guess`. Inside, always the whole work, whatever is wrong: `passwords.verify`, then the code against the secret or against the recovery codes. Person switched off, one-time password too old, code missing: all the same
   `credentials`. When both are right, take the code away in **one** statement: `UPDATE staff SET otp_step = $2 WHERE id = $1 AND otp_step < $2`, or `array_remove` with `$2 = ANY(recovery)`; nothing changed → somebody was quicker with the same code → wrong. Then `attempts.clear`, a new hash when `outdated`, a session of **eight hours** that never gets longer, at most five
   per person. Log for people that exist: `login.failed` with `reason` `password` or `code`, and once per lock `locked`. For an unknown address nothing: people type passwords into the wrong field.
6. **Changing somebody.** Transaction: all owners who are switched on, `ORDER BY id FOR UPDATE`, then the person. Whoever asks is not among them any more → `forbidden`. The last one would go → `conflict` "The last owner has to stay". A new role, `disabled: true`, `resetOtp` and `newPassword` end all sessions of this person in the same transaction. `resetOtp` empties secret, recovery
   codes and step. Switching off keeps the password and the app ("the same as before", says the page).
7. **`newPassword?: boolean`** is new in the body, `oneTimePassword?: string` in the reply. Today a colleague who has forgotten the password can only be helped with `create-admin`, and that makes an **owner** out of everybody. The app stays linked. In `edit-dialog.tsx` one more block, "Forgot the password?", with a confirmation and the same view of the password as
   in `add-dialog.tsx` (make one component of it); the pretend server and its test learn it, too.
8. **`add(person, by)`**: a new person as in `POST staff`; somebody known gets a new one-time password, this role, is switched on and has no app any more. One transaction, log with `{ name: by }`.
9. **Cleaning.** `staff_sessions` into the list of `removeExpired`. `removeOld`: lines of the log after 24 months (`set_config('game.erase', 'on', TRUE)` first), then everybody who is switched off and stands in no line any more, neither as `staff_id` nor as `target`.
10. **Tests.** `support/staff.ts`: `colleague(world, role)` → `{ phone, email, password, secret, code() }`: a `Phone` with the session of the console, so everything about a request can be forged; `code()` moves the clock by 30 seconds first, because each code works once.
    - `access.test.ts` goes through **all** keys of `ADMIN_ACCESS` for which `app.hasRoute` is true: no session → 401; role too low → 403, whatever the body is; high enough → neither. Before the first steps only the five. So the routes of T-085 and T-086 are checked without a new line
    - `team.test.ts`: the first visit from beginning to end; same code, same recovery code, same new secret twice at the same moment; replay, foreign secret, changed body; limits with `RATE_LIMIT_SCALE: '1'`; the answer for an unknown address equals the one for a wrong password; two owners make each other a viewer at the same moment and one stays; two invite the
      same address; sessions end after eight hours and after every change; no address in `audit` or in `world.log`; 24 months; `sealAgain` reaches the new columns
11. **Documents.** README: the guard with three parameters, `services.audit`, the row "Console accounts". DEPLOYMENT 2.4: the password works for seven days. DATA_MAP part I: names of the tables, sessions eight hours, who has left goes with the last line about them.

## Easy to get wrong
- **An error inside `tx` takes the line in the log back.** Write `login.failed` with `db`, after `attempts.guess`, before you throw. `attempts` cannot be used inside `tx` at all
- Check the last owner **after** the locks. With the database in memory everything happens one after the other. Run it once on a real one: `docker compose -f infra/compose.test.yml up -d --wait db`, then
  `TEST_DATABASE_URL=postgres://postgres:test@127.0.0.1:54319/postgres npx vitest run --project server console/ --maxWorkers=2`
- Never write the secret, a code, a password or a typed address into the log of the server or into `audit`
- The page asks for the old password only when it does not know it, and `needsPasswordChange` must be in every reply of `login` and `me`: `undefined` means "an old server" to it
- `router.route('GET /admin/api/me', …)` has to stand there word by word, otherwise `npm run status` does not see the route
- No mail, no "forgot password" link: the console promises "This console sends no mail"

## Done when
- [x] `npm run cli -w @game/server create-admin you@example.com`, then `npm run dev`: a first visit with a real authenticator app works at http://localhost:5173 (seen on 30 December with a program that reads the QR code from the screen and computes the codes by RFC 6238; nobody has held a phone in front of it yet)
- [x] `access.test.ts` and `team.test.ts` are green on both databases, and `test/cli.test.ts` without a change (also `door`, `guesses`, `audit` and `jobs`: 82 tests on each)
- [ ] A second agent has read the guard, the log-in and the locks, and has tried to get in without a code
- [ ] `npm run check` is green, and the ten routes are gone from `npm run status -- --details`

## Seen from outside
- `apps/admin/src/lib/objectives.ts:40` still says "Raise a level N times"; the game says "Let your Brumigos grow N levels" since 03:44 UTC. Only the words

## Where it stands
**Works:** all steps. Seen on 30 December: `test/console/`, `jobs`, `cli` on the database in memory and on PostgreSQL (82 tests on each); the page tests; the walks `team` and `firstVisit`; a whole first visit in a real browser in front of the real server (`create-admin`, own password, the QR code read from the screen, codes from an independent program, recovery codes, invite, forgotten password, a used code, a recovery code), and the pictures of it. The ten routes are not under `missing` in the status any more; they stand under `begun` until this task is done. **The attack is over, its repairs are in** (section below). **Missing:** the last complete runs (the `verify` command on both databases, the whole server project, `npm run check`), and one visit with a real phone in the hand. **Next step:** these runs, then `done`.

**The whole check on 30 December,** while a dozen people changed files: types, lint, recipes, content and backlog green; of 4,287 unit tests 16 were red in that one run (15 in files that were being changed or ran out of time, one of this task that ran out of time), and all 16 were green when they were repeated. The `verify` command of this task is green word by word. So the fourth box waits for one complete green run, and for `done`.

Is each protection proven? In a copy of the server 63 of them were taken away one at a time (a nonce, a lock, a condition in a statement, a limit, a rule of the database): a test notices every single one, the lock of the owners only on PostgreSQL. Six had no test before, among them a password change that began before an owner gave out a new password, and a sealed column that is missing in `jobs/keys.ts`.

**Decided by the page 2026-12-29-a (30 December, 03:05 UTC), for whoever attacks this task to build:**
- **Another app needs the password.** When an app is linked already, `POST otp/confirm` asks for the current password as well and refuses with `credentials` without it. A stolen session could otherwise lock out the person it belongs to. The first visit stays as it
  is: there is no app yet, and the password was typed a minute ago. The page asks for it only in that case.
- **One-time passwords without look-alikes.** People read them to each other on the phone: the same letters as `newCode()` for friend codes, long enough for the same strength.

**The attack (since 30 December, 03:00 UTC, by somebody who did not build it).** Found and repaired, each with a test in `test/console/attacks.test.ts`:
- **A session that an owner was just ending could still finish what was under way:** save another password, link another app, invite another owner. The person was locked out, or a thief had a way back in, although all sessions had ended. Now each of these asks
  once more for the own session after it holds the lock of the person (`stillIn` in `staff.ts`), in a statement of its own, because one that has waited for a lock still sees the sessions of before
- **Two circles in the database:** a log-out against a change of the same person waited for each other for a second (PostgreSQL stopped one, `tx` tried it again). `FOR NO KEY UPDATE` instead of `FOR UPDATE` in `staff.ts` and `staff-door.ts`: a line in the log only needs the id of a person, and no change here touches it. The locks still
  keep changes apart. T-222 wanted the same for these rows
- **`POST otp/confirm` takes `password`** (decision above): the guesses count together with those of `POST password`, so nobody gets six more. The password comes first: without it nobody hears whether the code was right
- **A crowd in front of the console could keep all families from logging in.** `POST /admin/api/login` is the only public route that checks a password without a work challenge, and all passwords waited in one queue with two places. The console now has a queue of its own with one place
  (`staff.passwords`). `ADMIN_NETWORKS` is still the first door
- **A known address answered later than an unknown one,** by 0.1 to 0.2 ms (600 tries each, PostgreSQL): the line `login.failed` was written behind the answer, but begun before it. Now it begins when the answer has left, and both take the same time
- **`test/support/waiting.ts`:** a test about the same moment keeps its transaction open until PostgreSQL says that somebody waits for it, and circles are counted by the transactions that have to begin again. The first version of my own test slept for 300 ms and counted lines of the log: two of the protections could be taken away, and it stayed green
- **Proven:** each of the thirteen protections of this attack was taken away once, in a copy, in front of PostgreSQL, and a test noticed every one. The storm was green with 12 seeds on each database
- **`test/console/storm.test.ts`:** six people sign in and out, change passwords, apps and each other at random, twelve at the same moment. At the end every account is what the log says when it is read from the beginning, there is an owner, and nobody has waited in a circle. `ROUNDS=300` on PostgreSQL is green as well
- **One-time passwords are twenty letters of `newCode()`** in groups of five, 96 bits as before. Whoever types them needs no dashes and no capital letters: that is only true as long as the one-time password waits for an own one (`passwordOf`)

What to know when you attack: with a **stolen password** somebody can try 20 codes in an hour from many networks, of which three are right at any moment: about one chance in 700 for each day, and each try stands in the log. And 20 wrong tries in an hour, also by a stranger who only knows the address, lock this address for everybody until the hour is over. Both need
the door to be open: `ADMIN_NETWORKS` (T-222, step 6, lets `check.sh` complain about an open one).

Found, but too big for this visit, so each has a task of its own:
- **T-142:** a restored backup brings back who was switched off since then, with role, password, app and living session (seen with the real script and two databases). The guide for the emergency "log everybody out" had forgotten the colleagues; that line is repaired
- **T-143:** with nothing but a stolen session of an owner somebody can invite another owner or get into the account of one, and is then two people for the rule of T-085. The team should ask for the password as well, as `otp/confirm` does

The service has three files, because one had 500 lines: `staff-door.ts` (guard, log-in: read this one when you attack), `staff.ts` (own account, team), `staff-table.ts` (rows, and how their sealed parts are opened). `audit.ts` asks the last one for addresses, so nobody waits in a circle.

Decisions, each with its reason:
- **Order of the noes in `PATCH staff/:id`:** whoever asks is no owner any more -> `forbidden`; nobody has this id -> `notFound`; the last owner would go -> `conflict`; the own account -> `forbidden`. With the own account first, `conflict` could never happen, because the only other owner is always somebody else
- **Log-in ends in one transaction under the lock of the person:** the password and the code are checked before it, always with the same work. Inside, one statement asks once more for the same password and the same app and takes the code away, then the session is made. Otherwise a log-in that is under way would survive "Forgot the password?" or an unlinked app, although those end all sessions
- **`login.failed` is written in the background,** like the mail to the owner of a known address in `accounts.ts`: otherwise a known address would answer later than an unknown one. Tests wait with `world.settled()`
- **Recovery codes are kept as `lookup.hash('recovery', id + code)`,** not as a plain hash: ten letters are few enough to try all of them when somebody has a copy of the database. T-107 has to look for them with the old and the new key, as for `email_hash`
- **Addresses of colleagues have an own kind of look-up hash (`staff`):** with `email`, somebody with a copy of the database could see which family belongs to a colleague
- **The code that links an app cannot log in as well:** its step goes into `otp_step`
- **Switched off, one-time password too old:** the log says `password` as the reason. The page only knows the words password, code and locked
- **The general limit per session counts after the guard, in the route helper (step 1),** so requests that the guard refuses only count for the network. They cost no more than a request without any session
- **The helper also refuses limits that count nothing for `public` routes,** and a guard in front of a route that needs a proof: the same trap as in step 1
- **An invitation takes the same lock as a change and asks once more whether the asker is an owner:** the slow hash of the one-time password lies between the guard and the insert, so an owner who is losing the role could otherwise still make another owner
- **`must_change` and `password_until` belong together (CHECK):** a one-time password without an end cannot be written
- **`locked` is written once per lock and per address,** not once per network: a crowd of networks could otherwise fill the log. A counter `staff:locked:<hash>` that lives as long as the rest of the lock remembers it
- **A new hash for an outdated password is made after the answer:** the code of this log-in is already used up, so nothing may go wrong any more
- **`add` for somebody known goes the same way as `PATCH`,** also for the last owner, and writes `staff.change` with everything that it did
- **`resetOtp` also forgets an app that waits for its first code**
- **The tests have five files instead of two,** one for each subject: `access` (who may call which route, forged requests), `door` (log-in, codes, sessions), `team` (inviting, changing, the last owner), `guesses` (the real limits), `audit` (the log). Together they would have had more than 900 lines
- **`Phone` in the tests now really has a network of its own.** Its comment said so, but 256 phones shared one `/24`, so limits by network met the wrong ones
- **The button "New password" is off for somebody who is switched off:** the person could not use the password, and would only read that it is wrong
- **The first-visit page shows only the steps that are needed:** after a forgotten password that is one of three, and "only worked for this first visit" was not true any more
- **The test about a new data key asks the database which columns are sealed** (their names end with `_enc`): before, it walked along the list in `jobs/keys.ts`, where a forgotten column cannot miss itself. The guide says so too
- **The "developer" test puts a second server in front of the same database:** with a database of its own and full-price passwords it needed 13 seconds on a busy machine and once ran out of time. Now it also shows that the same session is refused by one server and let in by the other
