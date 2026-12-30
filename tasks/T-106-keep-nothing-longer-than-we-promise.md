---
id: T-106
title: Keep nothing longer than we promise, and keep the proof of a yes
phase: 2
tier: sonnet
size: M
area: server
status: taken
since: 2026-12-30 10:43
by: 2026-12-29-a
needs: [T-079]
files: [apps/server/src/db/migrations/008_limits.sql (new), apps/server/src/jobs/cleaning.ts, apps/server/src/jobs/index.ts, apps/server/src/services/farewell.ts, apps/server/src/services/settlement.ts, apps/server/src/services/consents.ts, apps/server/src/services/consent-proofs.ts (new), apps/server/src/services/consent-versions.ts, apps/server/src/services/export.ts, apps/server/src/services/players.ts, apps/server/src/lib/crypto.ts, apps/server/src/mail/texts.ts, apps/server/src/routes/auth.ts, apps/server/src/routes/link-texts.ts, apps/server/src/routes/links.ts, apps/server/src/config.ts, apps/server/src/cli/consent-proof.ts (new), apps/server/src/cli/second-letter.ts, apps/server/src/cli/index.ts, apps/server/src/services/letters.ts, packages/core/src/routes.ts, packages/core/src/index.ts, packages/core/src/rules/calendar-roll.ts, packages/core/src/rules/old-times.ts (new), packages/core/src/rules/encounters.ts, packages/core/test/old-times.test.ts (new), apps/server/src/jobs/old-hours.ts (new), apps/server/test/jobs.test.ts, apps/server/test/db.test.ts, apps/server/test/cli.test.ts, apps/server/test/config.test.ts, apps/server/test/public.test.ts, apps/server/test/support/page.ts, apps/server/src/db/migrations/027_pauses.sql (new), apps/server/src/services/signals.ts, apps/server/src/services/support.ts, apps/server/src/services/pauses.ts, apps/server/src/services/friends.ts, apps/server/src/services/accounts.ts, apps/server/src/mail/templates.ts, apps/server/test/accounts/letters.test.ts, apps/server/test/accounts/proofs.test.ts (new), apps/server/test/accounts/new-yes.test.ts (new), apps/server/test/accounts/leaving-alone.test.ts (new), apps/server/test/accounts/leaving.test.ts, apps/server/test/accounts/family.test.ts, apps/server/test/console/pause.test.ts, apps/server/test/console/pauses.test.ts, apps/server/test/adapters/mail.test.ts, tools/test/promises.test.ts, apps/server/test/shop/settlement.test.ts, apps/mobile/test/privacy-gate.test.ts, e2e/letters.spec.ts, .env.example, infra/compose.production.yml, infra/README.md, docs/legal/en/privacy-notice.md, docs/legal/es/privacy-notice.md, docs/legal/en/delete-your-account.md, docs/legal/es/delete-your-account.md, docs/legal/en/parental-consent.md, docs/legal/es/parental-consent.md, apps/mobile/test/features/pairing.test.ts, apps/mobile/test/features/settings.test.ts, apps/server/test/accounts/consent.test.ts, apps/admin/src/lib/ledger.ts, apps/admin/test/words.test.ts, docs/legal/RELEASE_CHECKLIST.md, docs/legal/README.md, docs/legal/DATA_MAP.md, docs/legal/SAFETY_CONCEPT.md, docs/COMPLIANCE.md, docs/SECURITY.md, apps/server/README.md, apps/server/test/accounts/export.test.ts (new)]
verify: npx vitest run --project server accounts/ shop/settlement jobs db config cli && npm run legal && npx vitest run --project tools legal-texts
parts: []
---

## Goal
Every time limit in the privacy notice has to be true in the database. Four are not: the list of bookings keeps for ever at what minute a child was playing (gap G18), the years for bills stand twice and can differ (G4), the proof that a parent said yes disappears together
with the child, and nobody is asked again when the grown-up who said yes leaves the family (both G17). Must be done before the store pages open.

## Read first
- `docs/legal/DATA_MAP.md` sections 3 A, D, F, 6 and 7. `docs/COMPLIANCE.md`: G4, G17, G18 and question L17
- `apps/server/src/db/migrations/002_game.sql`: `ledger`, `ledger_is_append_only()`. `apps/server/src/jobs/cleaning.ts`: `removeOld`
- `apps/server/src/services/farewell.ts`: `removeKid`, `erasePlayer`, `eraseFamily`, `deleteDue`. `services/consents.ts`, `consentMail` and the page `/link/consent` (T-079)
- `forgetHours` in `packages/core/src/rules/calendar-roll.ts`: the same promise for the saved game, already kept

## What is there already
- `ledger(id, player_id, at, currency, delta, reason)`. The trigger refuses every UPDATE, and a DELETE unless `set_config('game.erase', 'on', TRUE)` was said in the transaction. `reconcile` adds up `delta` and never looks at `at`; only the export and the console show the time
- `BALANCE.limits.exactTimesDays` = 90. In the saved game an old time becomes noon of its day; "noon to the millisecond" is the mark that it was rounded
- `settlement.forgetOld()` deletes orders after `3_653 * DAY`, a fixed number. `{{RECEIPT_YEARS}}` in the texts comes from `infra/operator.env`; T-078 hands other values of this file to the server, one by one, in `x-server.environment`
- `consents(player_id CASCADE, version, given_by SET NULL, at)`, after T-079 also `told_at`. `Consents.remind()` writes to `given_by`, or to the grown-ups who are still there, about rows without `told_at`
- `lookup.hash('email', normalEmail(address))` is how an account is found. `Lookup.hash(kind, value)`: a new kind goes into its type

## Steps
1. **The hour goes (G18).** `007_limits.sql`: index `ledger_exact ON ledger (at) WHERE at % 86400000 <> 43200000`, and `CREATE OR REPLACE FUNCTION ledger_is_append_only()`: an UPDATE passes only when `current_setting('game.forget_hours', TRUE) = 'on'`, the new `at` is noon of the old
   day (`OLD.at / 86400000 * 86400000 + 43200000`) and every other column is the same. `forgetHours(base)` in `cleaning.ts`, called by `removeOld`: rows older than `exactTimesDays` that are not at noon, 5,000 per statement until none is left. Days in UTC: the server does not know in which zone somebody was three months ago.
   In the same file the index `orders_ordered_by ON orders (ordered_by)`: this foreign key has none, so whoever is erased makes the database read all orders. Measured on 30 December 2026 beside 300,000 of them: 47 ms for each account, 4 ms with the index. A run of `farewell.ts` erases up to 10,000
   and has to end before the ten minutes of its lease.
2. **One number for the bills (G4).** Setting `RECEIPT_YEARS`, whole number from 1 to 30, 10 when it is missing → `config.receiptYears`; `forgetOld` uses it with 365.25 days. `infra/compose.production.yml`: `RECEIPT_YEARS: ${RECEIPT_YEARS:-10}` beside the four values of T-078. `docs/legal/README.md`, row `{{RECEIPT_YEARS}}`: "The server reads the same line".
3. **The proof stays, without the child (G17).** `consent_proofs(id UUID PK, who TEXT, version TEXT, at BIGINT, ended_at BIGINT)`, indexes on `who` and `ended_at`. `who` = `lookup.hash('consent', address)` of the grown-up who said yes; when that one is gone already, of each who is still there.
   `Consents.keepProof(t, childIds)` writes the lines, called before every erasure: `removeKid`, `takeBack`, `eraseFamily`. Nothing else is kept: no name, no number of the child, no age. `removeOld` deletes them `PROOF_DAYS` (3 × 365) after `ended_at`; 0 means that no line is written.
4. **Finding it.** Command `game consent-proof <email>`: prints version, day of the yes and day of the end for every line of this address, or "nothing is known". So a letter "I never agreed" can be answered. One file `consent-proof.ts`, one entry in `COMMANDS`.
5. **The other grown-up is asked (G17).** When `deleteDue` erases one of two grown-ups: children whose `given_by` was this person get `told_at = NULL` in the same transaction, so the next round of `remind()` writes to the one who stays. The letter then begins with
   *"The grown-up who allowed us to store the game of {nickname} has left your family. Now you decide."* · *"La persona adulta que nos permitió guardar el juego de {nickname} ya no está en tu familia. Ahora decides tú."* On `/link/consent` the first button is called *"Yes, {nickname} plays on"* · *"Sí, {nickname} sigue jugando"* and writes a **new** yes:
   `given_by`, `at` and `version = CONSENT_VERSIONS[0]`, with the link to that text above the button. The second one deletes, as before. **No answer changes nothing:** the first yes was good, and we do not threaten.
6. **Texts**, both languages, new date in the head: privacy notice, row "Your consent" → *"With the child's profile. Then, for 3 years, only this: a code made from your address that nobody can turn back, which text, when you said yes and when it ended. Nothing about your child."*
   `delete-your-account.md`: one more row "Proof of your yes" with the same sentence. DATA_MAP: 3 A, D, F, 6 and 7. COMPLIANCE: G4 (only the logs are left, T-111), G17, G18.
7. **Tests.** Ledger: 89 days stay exact, 91 days are at noon, the sum of `reconcile` is the same, a changed `delta` is still refused with the switch on, twice changes nothing. Bills: 1 year and 30 years. Proof: child removed, yes taken back, family deleted after 14 days, a family that was never confirmed has no child and leaves none; gone after three years;
   the export of another family with the same child name shows nothing. The other grown-up: letter, new yes, silence.
8. **No table without a line.** One more test in `db.test.ts`: every table of a migrated database (`information_schema.tables`, schema `public`, without `things` of this test and the list of migrations) stands in backticks in `docs/legal/DATA_MAP.md`. On 29 December 2026 the names of `accounts`, `families`, `players`, `approvals`, `friendships`, `gifts`, `jobs`, `live_config`, `audit`,
   `staff` and `staff_sessions` were missing there, although section 3 describes nearly all of them: write the names in. From then on nobody can add a table without saying why we keep it and for how long.

## Easy to get wrong
- **Decided, until the lawyer answers L17:** 3 years, no name, the other grown-up is asked. Each is one constant or one sentence, so a different answer costs minutes. Say so in COMPLIANCE
- The proof holds a keyed hash. When the look-up key changes (T-107), old lines can only be found with the old key: keep old keys in the vault, and let the command try all of them
- `eraseFamily` also runs for families that are forgotten because nobody confirmed the address or nobody played for a year. The proof is kept for the second, the first has no child
- `game.forget_hours` is set with `TRUE` as third argument: only for this transaction. Otherwise the connection keeps the permission
- Never print the address in a log, and never the result of the command into one
- The yes for a child who stayed only one day counts, too. Rows of `consents` for an older text of the same child: one line each

## Done when
- [x] `sh infra/stack.sh staging exec server game consent-proof …` answers on a staging machine, or the same command with `npm run cli -w @game/server --` on a demo family
- [x] No row of `ledger` is older than 91 days and exact, shown by a test
- [x] A new table that is not in DATA_MAP makes a test red (try it with an empty one)
- [x] G17 and G18 are done in COMPLIANCE, and "True today?" says yes in every line of DATA_MAP section 6 except the logs
- [x] `npm run check` is green (17:29 UTC, 30 December)

## Where it stands
**PAUSED since 30 December, 17:11 UTC: the owner goes on on Saturday, 2 January 2027.** Nobody works here now. Everything is on GitHub, and `npm run check` is green with it (17:29 UTC).

**Built and complete.** 65 tests of the last change are green on PostgreSQL, and the five red ones that the builder was looking at came from others or from a busy machine: all are green now. **The very next step is the second pair of eyes:** somebody who has built nothing of it tries to find a row, a column or a letter that stays longer than the notice says, or a yes that nobody could prove any more. Then `done`.

**Works** (15:10 UTC, 30 December)
- Step 1: `008_limits.sql` is complete and on GitHub, so it is never changed any more; whatever else the database needs gets the next free number. `forgetHours` in `jobs/cleaning.ts` with its tests in `jobs.test.ts` and `db.test.ts`
- Step 3: whoever said yes for a child leaves a line in `consent_proofs` for 3 years (`services/consent-proofs.ts`, `Consents.end`, called by `eraseMember` and `eraseFamily`). Step 5, first half: when the one who said yes leaves, the grown-up who stays gets the letter (`told_at` is emptied).
  15 tests in `accounts/proofs.test.ts`, green in memory and on PostgreSQL. **`farewell.ts` is finished**, T-222 may have it

- **Whoever stays away** (found while counting columns against the notice: the rules forget hours only on the first visit of a day, so of a child who does not come any more everything stayed exact for ever). `packages/core/src/rules/old-times.ts` holds the rule for both: `forgetHours` for whoever plays, `withoutOldTimes` for whoever
  does not; the job `old hours` (`jobs/old-hours.ts`, once a day) asks it for everybody else and `Players.forgetOldTimes` saves. More than before loses its hour now: planted seeds, the first friend, the last look into the album, the beginning of the game, visitors and trails that wait, helpers that rest.
  Tests: `core/test/old-times.test.ts` (21) and `jobs.test.ts`, in memory and on PostgreSQL. **`players.ts` is finished**, T-222 knows it

- **The name of a friend** (found on the way): since commit `59afe66` the number in the name (`uid`) of everybody who was met on the map was `window * 4096 + slot`: every saved game said for ever in which half hour and in which cell of the map a child had been, and a trade told it to the other family. DATA_MAP promises minutes to hours for these numbers.
  Now the seed of that day is mixed in (`wildNumber` in `rules/encounters.ts`): phone and server still find the same name without asking each other, and the seed is deleted after 30 days. Two tests in `old-times.test.ts`, all 592 tests of `core` are green

- Step 2: `RECEIPT_YEARS` is one number for the server and the texts (`config.receiptYears`, `settlement.forgetOld`, `infra/compose.production.yml`), tested with 1, 10 and 30 years. Production does not start with the `MAIL_FROM` of the example, and `.env.example` says where the way to the service account stands (second letter below)

- Step 5, second half, and points 1 to 8 of the letter of 15:10 UTC below: `/link/consent` asks for a new yes (`Consents.renew`), beside the way to the text; whoever said yes and is paused for a danger counts as somebody who has left; the export says the same after every pause; a signal `leaving` for our support; whoever was invited is warned before the address
  is confirmed. Tests: `accounts/new-yes.test.ts`, `accounts/leaving-alone.test.ts`, `console/pause.test.ts` (whole exports after three reasons), `public.test.ts`, `adapters/mail.test.ts`. 206 tests of accounts and pauses are green in memory and on PostgreSQL. **`farewell.ts` is finished**

- Step 4: `game consent-proof <email>` (`cli/consent-proof.ts`, 4 tests in `cli.test.ts`), tried by hand on a demo family: two lines for two children, *Nothing is known* for a stranger. The export of a grown-up shows every yes that has ended (`account.endedConsents`), and the last letter after a deletion says that a proof stays, when there is one
- `e2e/letters.spec.ts` has all new states of the pages behind our letters: 11 passed at 16:15 UTC, and once more those with the changed style at 16:20. Every picture was looked at (phone, small, computer, dark; both languages). Repaired: no single word stands alone in the second line of a button, and whoever taps twice marks no word in blue, which every picture
  is asked for now. The question to a parent in the app (`pairing`, 2 passed at 16:22 UTC) and the whole privacy notice were looked at on small, phone and tablet: nothing is cut, only the Spanish title of the notice was one line too long for the smallest phone and is *Aviso de privacidad* now
- Step 6: consent (new version 2026-12-30, four texts), privacy notice and *Delete your account* in both languages; DATA_MAP read once more against every table, every column and every field of a saved game; COMPLIANCE (G4, G17, G18, L3, L17, L25), SAFETY_CONCEPT (how to answer *I never agreed*), SECURITY, `docs/legal/README.md` (which numbers stand in a text and in the code),
  both README, point 9 below. The tests compare the texts with the letters, the numbers and the promise of the live Cheer-Off. The console has words for the signal `leaving`
- Step 8: `db.test.ts` reads the names of all tables in DATA_MAP. Tried with an empty table: red

- All tests of `accounts/`, `shop/settlement`, `jobs`, `db`, `config`, `cli`, `public`, `console/pause` and `console/danger` are green on PostgreSQL: 22 files, 469 tests, 16:26 UTC; after the change of the export once more those that read it (24 files, 326 tests)
- **The export shows every column** (found on the way: three new numbers of T-110 were missing in it, and so were the offer of an order, when the store was told about it and when a phone proved itself). `accounts/export.test.ts` compares ten tables with a real file; whatever is left out stands there with its reason. A new column makes it red
- The notice and the page about deleting name everything that stays for a while after a deletion, and what helps when the password is forgotten. `scanner` and `settings` (all legal texts on the smallest phone, twice as large letters) are green, their pictures were looked at

**Next step** (16:40 UTC): the verify command and `npm run check`. The page *Leave* in the app does not name the proof yet: asked for in T-316, which has that file.

**Decided, with the reason**
- `008`, because 007 belongs to T-272 by now and 009 is promised to T-111. On a new database it runs before 010 to 021, on an old one after them, so it only touches tables of 001 to 007.
- The proof is written inside `eraseMember` and `eraseFamily`, not by those who call them: an erasure that comes later cannot forget it.
- **A grown-up who leaves while the child stays gets a line in that moment, too.** `given_by` gets empty then, and a new yes for the same text takes over the row (`PRIMARY KEY (player_id, version)`): nobody could ever prove the first yes.
- `consent_proofs.own`: false when this address did not say the yes itself, but was still there when the child went and the one who had said it was gone. Without it the command would tell a parent of a yes that they never gave.
- Only addresses that were confirmed get a line. An address that nobody has confirmed may be a stranger's, and its letter promises that we forget it.
- Whoever has asked to leave is not asked about the children: that decision is made already. Who changes their mind (`keep`) is asked then, because `told_at` is still empty.
- A new yes counts as told (`told_at = at`): the second letter asks whether it was really the parent, and this yes came out of the mailbox itself.
- The page sends back the version of the text that it has shown. During an update two versions of the server run side by side, and the row has to say what was read.
- **Only the last yes of a child asks somebody.** An older yes whose giver has left has no reader any more; otherwise the grown-up who stays would hear of the same child twice and get two lines of proof.
- Two children who were added in the same moment give two equal lines. That is no mistake: the line says nothing about a child, so nobody can tell them apart.
- **Whoever stays away gets a new revision** when the job makes the old times of the saved game coarse, so the phone takes over the state of the server at the next visit. Otherwise phone and server would hold different days after a move to another time zone.
- The job asks the day of the game (`state.day.dayKey`) and not `players.last_day`: that one also moves for a grown-up who only looks into the rooms of the family. It reads whole saved games in pages of 50 and lets the rule decide, so there is no second list of places in SQL that could be forgotten.
- **The last walk stays exact, however old it is**: when it began, who stood there, running helpers, the last half hours of the echo globe, and `players.guard` (the time of the very last move). A phone that was without a network brings the rest of it whenever it is opened again, and there is no limit for that (`playedBefore` in `guard.ts`).
  Rounded down, an old move would count twice; rounded up, honest moves would be refused, and the friends of that walk would be lost. `core/test/old-times.test.ts` plays exactly that, cut at every third command. The notice says it in one sentence.
- The seeds of the last days stay in the saved game of whoever stays away for the same reason. They are random numbers of the family and tell nothing about a child.
- Stay exact as well: `players.created_at` and `consents.at` (the proof itself).
- **Who reads about a yes and whose yes it was are two conditions** (`HEARS` and `IS_THEIRS` in `consents.ts`). Whoever is paused for a danger gets no letter, but the line of proof is theirs: it is no letter, and only a person of our team can read it.
- While the one who said yes may not hear, the letter to the others says *cannot decide about it at the moment*. *Has left your family* would be untrue, and *is paused* would tell them what we tell nobody.
- A new yes for the same text takes over the row of a yes whose giver is still there, so the proof of that one is written first.
- The page gets `from` (*you*, *somebody*, *nobody*) and `version` instead of `yours`: only with *nobody* it asks for a new yes. Nothing is released yet, so no older page has to understand the answer.
- **Signal `leaving`, 40 points**, so it is in the queue of our support at once: children would stay, and nobody but somebody who is paused could decide about them; or somebody who is paused takes the whole family along. Neutral words, because they stand in the export. It goes when the account is kept. Whether such a deletion waits for a person is a question for the
  lawyer (COMPLIANCE, section 9). Not covered: the other grown-up is paused only after somebody has asked to leave.
- **The export says the same after every pause**: the reason is *write to us*, the lines about pauses have no words, and neither the days on which we looked nor friendships that have ended stand there, as long as the log knows of the pause (24 months). This changes a decision of T-088: until now a missing reason said *danger*. One difference stays on purpose: a single
  parent who is paused for a danger gets only the own part. Every line about a pause holds the number of the family for it, with an index (`027_pauses.sql`)
- Whoever has not confirmed the address gets only the own part of the export. The invented names of the family stand in it, as in the app.
- **What has ended stands in the export only for a confirmed address**: whoever types the address of somebody else must not learn that a yes was once said with it. `consent-proof` shows a yes of somebody who has left to whoever stayed, and says that it was not this one. It ends with 0 also when nothing is known, because that is an answer
- The question before a deletion is the same for all three readers of `/link/consent`: *Delete the profile of {nickname}?* Until the server has answered, and when the link can do nothing, the page is called *Your decision*: who is asked for a new yes has not said any yet
- **The last letter says what stays** (`goneMail`), and so does the page on which somebody decides to leave. The letter names the proof only when there is one, the page says *if you said yes for a child*
- **No copy of the consent of 24 December.** Nobody outside of the team has ever accepted it, and `infra/pages.mjs` builds the website only when every text in the folder is approved: a lawyer would have to approve a wrong draft as well. `CONSENT_VERSIONS` has one entry. A phone with an older build gets the sentence *the text has changed*
- **What fewer than five families did on a day goes after 90 days** (question 5 of T-110 below). The sums stay for ever because nobody is in them, and in the first weeks that is not true: one family alone may be out. The console never shows such a day, so nobody misses it. `removeOld` does it when `jobs/metrics.ts` does not count that day any more; how many they were stays, and what was paid.
  The weeks of a group go only when fewer than five families **began** together. When six began and four still walk, nobody can tell which ones, and T-110 needs that number. `services/numbers.ts` should say `null` and not `0` for such an old day: letter in T-110
- **The consent names the walks**, too: how many ended, how many at the campfire and how many were begun by two are counted since T-110. Nobody outside of the team has accepted a text yet, so the version stays 2026-12-30
- **The export shows what is stored and not what somebody finds useful**: also the offer of an order as it was shown and the moment in which a phone proved itself. Left out are keys, copies, numbers that only find a row, and the weight of a rule. The list with the reasons is the test itself
- The Spanish title of the notice is *Aviso de privacidad*, as every link calls it. With *para personas adultas* it was cut on the smallest phone
- **The notice says 3 years, 14 and 90 days in words that a test reads**: the number in the code and the number in the text turn red together (`accounts/consent.test.ts`)
- **Behind the secret of a link for somebody who was invited stands `.invited`**: the page has to say what confirming means before anything is sent, and opening a page sends nothing. Only our letter writes this word, and a link without it works, too.

**Seen from outside** (2026-12-30-a, 12:24 UTC, from the look at everything that protects a child): words for the texts in your list. Whatever a lawyer decides differently costs a sentence.
- **The live Cheer-Off of two families** (T-052) is missing in `privacy-notice.md` (en:86-88, es:88-90), in the consent (a new version) and in `DATA_MAP.md` (108 says "not yet", and 116). en: *Families who are friends can also cheer together at one table, live, with the same twelve pictures. The code for the table has to be told outside the game.* es: *Las familias amigas
  también pueden animar juntas en una mesa, en vivo, con los mismos doce dibujos. El código de la mesa hay que decirlo fuera del juego.* Then add these files to the second list of `tools/test/promises.test.ts`.
- **"For nothing else"** (`parental-consent.md:25`, en and es, and the first letter in `mail/texts.ts`): `jobs/metrics.ts` counts how everybody plays, children too. en: *to run the game, to keep it safe and to count how all families together play*, es: *para que el juego funcione, sea seguro y para contar cómo juegan todas las familias juntas*. A question for the lawyer (L3);
  if the answer is no, `metrics.ts` leaves out the role `kid`.
- **"This is the complete list"** (notice :36) needs three rows: sums of all families per day (nobody is in them, they stay); how many Brumigos somebody has already met in a place (no place, minutes to hours); notes of our support (what, when, why, on which days an account was opened, 24 months). And in 4.5 (en:89, es:90) a grown-up sees four numbers, not two: metres, minutes,
  Brumigos helped, conversations.
- **iPhone** (*In short*, en:17, es:17, `DATA_MAP.md:39`), en: *On an iPhone your own backup may hold a copy. We cannot see it.* es: *En un iPhone, tu propia copia de seguridad puede guardar una copia. Nosotros no podemos verla.*
- **Reading aloud** (section 3, DATA_MAP), en: *Read aloud uses the voice of your phone. Its maker decides whether that voice works on the phone or over the internet.* es: *Leer en voz alta usa la voz de tu teléfono. Su fabricante decide si esa voz funciona en el teléfono o por internet.*
- `es/parental-consent.md:39`: *¿Podemos guardar la partida de {nickname}?* instead of *¿Guardamos bien…?*, which sounds as if it were done already. Both languages leave out the random number of the child's phone, the friend code and the counted conversations.
- `DATA_MAP.md:34`: the position is used twice, when a grown-up places the globe and on the live map. `:68` and question L3 in `COMPLIANCE.md` name glasses, hearing aid and wheelchair, but not headscarf and skin colours of the figure: add both and ask whether that is data of Art. 9 (our proposal: no, it is the choice of a toy).
- `docs/SECURITY.md`, one row: *Whoever joins as a grown-up: every other grown-up with a confirmed address gets a letter with the invented name and the day. Before the own address is confirmed nothing about a child can be changed (`families.needVerified`).*
- Notice en:145, es:147, *every step is written down*, is not true for leafing through the lists of the console: T-088 repairs it.

**Seen from outside** (2026-12-30-a, 14:13 UTC, from an owner who began with nothing but our documents), because both files are in your hands:
- `apps/server/src/config.ts` starts in production with the `MAIL_FROM` of the example (the default comes from `brand.supportEmail`), and then no letter ever arrives. The other examples are refused there already: *"MAIL_FROM is still the example: no letter would arrive"*, and a case in `config.test.ts`
- `.env.example`, at `GOOGLE_SERVICE_ACCOUNT`: the way stands in `docs/DEPLOYMENT.md`, section 3.3, line 5. "section 3" let somebody search for a quarter of an hour
- T-222 waits for you: it changes `farewell.ts` and `players.ts` right after this task

**Seen from outside** (2026-12-29-a, 14:47 UTC, from the second look at T-061), one word in the consent that is in your list: `docs/legal/{en,es}/parental-consent.md`, lines 41 and 52, say *this phone*, but the parent reads the text on their own phone and means the phone of the child. *The phone of {nickname}* is true on both.

**Seen from outside** (2026-12-29-a, 16:35 UTC, from T-316), one sentence for `docs/legal/{en,es}/delete-your-account.md`, behind *Type your password* in step 3, because the app helps there now: *Forgotten? "New password" below the field sends you a letter. Sign in with the
new one, and you go on right there.* / *¿La olvidaste? «Nueva contraseña», debajo del campo, te envía una carta. Entra con la nueva y sigues ahí mismo.* Not in bold: `namesInTheLegalText` in `e2e/account.spec.ts` takes the first three names in bold for buttons.
**Done** at 16:40 UTC, as a paragraph of its own behind the three steps, so that they stay short for everybody else.

**Seen from outside** (2026-12-30-a, 15:10 UTC, from the second look at the server): `services/families.ts`, `pauses.ts`, `letters.ts`, `sessions.ts` and `accounts.ts` have new rules since 14:58 UTC, with tests (`console/danger.test.ts`, `console/pause-doors.test.ts`, `accounts/family.test.ts`; reasons in the journal of 2026-12-30-a).
These places in your files should ask the same questions. The first four were tried in a copy: an own test and all tests of `accounts/` and `console/pause` stayed green.
1. **`consents.ts`, `YES_AND_READERS`:** `AND ${mayHear('g')}` in the `JOIN` of the accounts, from `./letters.ts`. It holds for the second letter, for writing it again and for the letter about a deleted child; the second letter goes out after the pause (`told_at` stays empty, and what nobody could read does not count as sent). When the one who said yes may not hear, the other confirmed grown-ups
   of the family are the readers, as if that one had left. Your letter of step 5 needs the same condition. Tests: nothing during the pause, one second letter afterwards, and the other grown-up hears of the deletion
2. **`export.ts:58`:** `hasAll = (await this.families.isVerified(db, session.playerId)) && (!session.suspended || !(await this.families.hasOtherGrownUp(db, session)))`. `ONLY_YOU` is true for three people then, so its words have to fit all of them: *This file has only your own part. Confirm your address, or write to us if you need more.*
3. **`farewell.ts`, `needSay`:** it is `this.families.needSay(t, session)` now, the same rule in one place (`accounts.holderOf` asks it as well)
4. **`farewell.ts`, `eraseOne`:** `await this.sessions.endKidsBeside(t, [playerId])` before `eraseMember`, so that a child's game does not stay on the phone of a grown-up who has left. The child's own phone goes on
5. **`farewell.ts`, `beginDeletion`:** when the last grown-up who can decide leaves and children stay, a line in the risk queue (a new rule in `services/signals.ts`, neutral words, ids only), so that support looks before the 14 days are over. The same when a grown-up who is paused is the last one and asks to delete the whole family: whether that waits for support is a question for the lawyer. `inactivityMail` asks `mayHear`, too
6. **The export says the same after every pause**, whatever its reason was: no `pausedWhy`, but one neutral sentence (*ask us*); the lines about pause and end without words, no days on which we looked. More is given by a person who is asked. That changes a decision of T-088 and `DATA_MAP.md:154`, so it is a question for the lawyer as well (`COMPLIANCE.md`, section 9). Test: the exports after three reasons have the same keys and
   the same number of lines
7. **`mail/texts.ts` (`verifyEmail`, `resetPassword`), `accounts.open` where `code` is not null, and the page in `routes/link-texts.ts`:** whoever was invited reads it before confirming. en: *Somebody invited you into a family that is already here. Its grown-ups see and change everything about the children in it, also about a child that you add. You do not know them? Then do not confirm.* es: *Alguien te ha invitado a una familia que ya existe.
   Sus adultos ven y cambian todo sobre los niños que hay en ella, también sobre un niño que tú añadas. ¿No los conoces? Entonces no confirmes.* No invented names before the address is confirmed. After it the letter `invitedMail` names them already
8. **`routes/link-texts.ts`, `links.ts`:** `/link/consent` can answer 403 `suspended` now and shows the general *Try again*. Better, en: *This does not work with the link right now. Please write to us, and we will help you with it.* es: *Ahora mismo esto no funciona con el enlace. Escríbenos y te ayudamos.* It names neither a pause nor a reason
9. **Documents.** `SAFETY_CONCEPT.md:69`: a no, the end of a child's friendship, logging out others and more money need a confirmed address, too. `:70`, instead of *When the reason is a danger, this holds also while the whole family is paused*: *When anybody of the family is paused for a danger, or when a stranger was in an account and there are two grown-ups, this holds also while the whole family is paused. After a danger only our support decides
   about the children, also when no other grown-up is left.* `:177` (step 3 of the first hour), after *forgets the password*: *and logs out the phones of the children as well. Look first who has joined the family since then: a grown-up whom the family does not know has an own mailbox. Pause that one alone, then the whole family.* `DATA_MAP.md:218`, instead of *and after a pause for danger as long as there is another grown-up at all*: *and while anybody of
   the family is paused for danger, also when nobody else is left; after somebody else was in an account, as long as there is another confirmed grown-up*

**Seen from outside** (2026-12-29-a, 16:50 UTC, from T-110), what the server keeps of a day and for how long. Nothing here stops you.
1. **90 days, gone with the player:** `player_days` has `ended`, `campfires` and `together` since `023`. Your export and DATA_MAP D have them already, thank you. `trades` is always 0 there now and nobody writes it any more; the column goes with a later version.
2. **For ever, without a reference to anybody:** `metrics_days` (new: `active_ms`, `ended`, `campfires`, `together`) and the new table `metrics_weeks` (`began`, `week`, `families`, `walked`, `meters`): all families that began in the same week are one group, for the twelve weeks after it.
3. **Children:** `COUNTED_ROLES` in `services/numbers.ts` is the one line of question L3. Without `'kid'` in it no sum, no share and no count of players has a child in it from then on. What has been added up until then stays. Tested in `console/charter.test.ts`.
4. **In your documents I have changed only these lines:** both notices, the row *Activity* and the row of the sums (*for each day and each week*); DATA_MAP D, `player_days`; DATA_MAP H, one sentence: the console says what was done on a day only when at least five families were out, and the table has the other days as well; STORE_FORMS, *per day and per week*.
5. **Two questions that are yours to decide.** In the first weeks one family alone will be out on some days, and `metrics_days` keeps the metres of such a day for ever: is that still a sum in which nobody can be found? One more half sentence for L3. And the consent names metres, minutes and talks, but not the outings; only the notice has the whole list.
**Done** at 17:10 UTC, both: see *Decided* above.
