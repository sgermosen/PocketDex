---
id: T-088
title: Write to a family when we pause an account, and lock out whoever got in
phase: 2
tier: sonnet
size: L
area: server
status: taken
since: 2026-12-30 12:12
by: 2026-12-30-a
needs: [T-085]
files: [packages/core/src/api.ts, packages/core/src/routes.ts, packages/core/src/balance.ts, apps/server/src/db/migrations/022_pause.sql (new), apps/server/src/db/migrations/026_danger.sql (new), apps/server/src/services/pauses.ts (new), apps/server/src/services/support.ts (new), apps/server/src/routes/console-families.ts (new), apps/server/src/services/letters.ts, apps/server/src/services/signals.ts, apps/server/src/services/sessions.ts, apps/server/src/services/export.ts, apps/server/src/routes/family.ts, apps/server/src/jobs/risk.ts (new), apps/server/src/jobs/index.ts, apps/server/test/console/pause.test.ts (new), apps/server/test/console/pause-storm.test.ts (new), apps/server/test/console/families.test.ts (new), apps/server/test/jobs.test.ts, apps/admin/src/parts/pause-why.tsx (new), apps/admin/src/parts/texts.ts, apps/admin/src/ui/dialog.tsx, apps/admin/src/pages/players/dialogs.tsx, apps/admin/src/pages/players/player.tsx, apps/admin/src/pages/players/texts.ts, apps/admin/src/pages/risk/risk.tsx, apps/admin/src/pages/risk/texts.ts, apps/admin/src/shell/use-counts.ts, apps/admin/src/lib/ledger.ts, apps/admin/src/lib/audit.ts, apps/admin/test/fake/handlers.ts, apps/admin/test/fake/world.ts, apps/admin/test/client.test.ts, apps/admin/test/fake-server.test.ts, apps/admin/test/words.test.ts, apps/admin/test/walk/flows-families.cjs, apps/server/README.md, docs/SECURITY.md, docs/DEPLOYMENT.md, docs/legal/SAFETY_CONCEPT.md, docs/legal/DATA_MAP.md]
verify: npm run typecheck && npx vitest run --project server console/ jobs accounts/ && npx vitest run --project admin
parts: []
---

## Goal
Our terms promise: a person decides, we write to you and say why, and you can answer. Today a pause happens without a word, and the console shows no address, so nobody could write even if he wanted to. The same button is our first help when a stranger has got into an account (class S1 of the safety concept), and today the stranger could go on exporting and deleting.
At the end, a small job looks for the two signs of a robot that only show over days.

## Read first
- `docs/legal/en/terms-of-use.md`, sections 5 and 7. `docs/legal/SAFETY_CONCEPT.md`: row "A family member who must not know where the child is" and "The first hour of S1"
- "Pause" in T-085 and what it has left in `services/support.ts` and `routes/console-families.ts`: one function for both routes, and nothing happens when nothing changes
- `apps/server/src/services/letters.ts` (all of it). `apps/admin/src/pages/risk/risk.tsx`, `PauseDialog` in `pages/players/dialogs.tsx`

## What is there already
- `letter<D>({ en, es })` → `(reader: { to, locale }, d) => Mail`; it adds the greeting and our address. `outbox.add(t, mail)` in the same transaction. Our letters come from the address of the support team, so an answer arrives there
- **The words of the reason are in the export already** (T-085, `Support.stored`): every line of the log about a player, with time, action and reason, never with the colleague. The console says so beside each field (`familyReads` in `apps/admin/src/ui/texts.ts`): *never write who told you something*. So whoever is paused for `danger` can read them, too: decide whether the reason of such a line stays out of the export, and say it in the hint of `PauseWhy`
- **The export also names the days on which somebody of the team has opened a player** (`looked` in `Support.stored`, since 30 December, C-579/21). For `danger` that is the same question as the reason: a day without any gift or letter tells a violent partner that the other one has asked us for help. The law knows an exception for the rights of others (Art. 15(4) GDPR): ask the lawyer (L25), and until then leave these days out of the export of such a player, like the reason
- **With whom a player is friends stands on the page since 30 December** (tab *Friends*, `readFriends` in `services/support-table.ts`): name, since when, and which grown-ups have said yes. Account 2026-12-30-a wants two things to follow from it here: a pause for a whole family, and a line that stays when a friendship ends, because today a contact that somebody ends is gone without a trace
- `accounts.account(t, playerId)` → `{ email, locale, … }` of a grown-up. `families.isVerified(t, playerId)`: was the address confirmed?
- `sessions.revokeAll(t, playerId)` ends all sessions and tells open lines. `Passwords.verify(password, stored)` says no to a stored text that is no hash, after the same time as to a wrong one. `POST /v1/auth/forgot` → a letter to the address of the account → `accounts.reset`. Nobody can change the address of an account today
- `session.suspended`, and `whileSuspended: true` on: `GET /v1/me`, export, delete and keep the account, first letter again, log out, `GET /v1/sessions`, `DELETE /v1/sessions/:id`. Everything else answers `suspended`
- `player_days(player_id, day, active_ms, …)`: local days, 90 of them, still changed later when a phone was without a network, usually within a week, after a long holiday later. `sessions(player_id, device_id, expires_at, …)`. `ConfirmDialog` shows its `children` between the effects and the reason
- `consents.writeAgain(address)` (attack on T-079): the second letter about a yes goes out once more, to the address of the account. Today only `game second-letter ADDRESS` calls it (SAFETY_CONCEPT, *A parent wants to delete*). A button for it on the page of a child would spare the support team the terminal; there the id of the child is known, not the address

## Steps
1. **Contract.** `api.ts`: `PAUSE_REASONS = ['robot', 'app', 'receipt', 'contact', 'takenOver', 'danger'] as const`, `PauseReason`, and `AdminPlayerRow.pause?: { at: number; why?: PauseReason }` while somebody is paused. In `routes.ts` the types ask for the reason where it is needed:
   `{ suspended: true; reason: string; why: PauseReason } | { suspended: false; reason: string }` and `{ decision: 'suspend'; note: string; why: PauseReason } | { decision: 'clear'; note: string }`. Both answer `Ok & { letters: number }`: how many letters are on their way. `reason` and `note` stay what they are: words for our log, never for the family.
2. **`022_pause.sql`**: `players.paused_at BIGINT`, `players.paused_why TEXT`, index `players (paused_at) WHERE suspended`. `suspended` stays the only switch. Whoever is paused already gets the time of the migration and no reason.
3. **Pause**, in the transaction of T-085: write both columns, empty them at the end. Then
   - letters to every grown-up of the family whose address is confirmed, each in the own language; for `danger` none
   - the end of a pause: `playsAgainMail`, but only when `paused_why` is set and is not `danger`. Whoever was not told about the beginning is not told about the end
   - `takenOver`: `sessions.revokeAll`, `UPDATE accounts SET password_hash = ''` for a grown-up, `DELETE FROM pair_codes WHERE family_id = …`. Only somebody who can read the mailbox gets in again, with *Forgot password*
   - log: `why` and `letters` beside the reason
4. **The letters**, `pausedMail<{ nickname, why, child }>` and `playsAgainMail<{ nickname }>`:

   | | en | es |
   |---|---|---|
   | Subject | We have paused the account of {nickname} | Hemos puesto en pausa la cuenta de {nickname} |
   | First | We have paused the account of {nickname}. Nothing is deleted: creatures, album and everything that you bought are still there. The rest of the family plays on. | Hemos puesto en pausa la cuenta de {nickname}. No se borra nada: las criaturas, el álbum y todo lo que compraste siguen ahí. El resto de la familia sigue jugando. |
   | `robot` | Why: it was played in a way that we only know from programs, for example for many hours without a break or faster than two thumbs can be (terms of use, section 5). | Por qué: se ha jugado de una manera que solo conocemos de los programas, por ejemplo muchas horas sin descanso o más rápido que dos pulgares (condiciones de uso, punto 5). |
   | `app` | Why: our server got messages that our app never writes. That happens when somebody has changed the app (terms of use, section 5). | Por qué: nuestro servidor ha recibido mensajes que nuestra aplicación nunca escribe. Eso pasa cuando alguien la ha modificado (condiciones de uso, punto 5). |
   | `receipt` | Why: a receipt of the app store was used here that belongs to another purchase (terms of use, section 5). | Por qué: aquí se ha usado un recibo de la tienda que es de otra compra (condiciones de uso, punto 5). |
   | `contact` | Why: we have a question about a contact with another family. Until it is answered, this contact has to rest (terms of use, section 5). | Por qué: tenemos una pregunta sobre un contacto con otra familia. Hasta que se aclare, ese contacto tiene que descansar (condiciones de uso, punto 5). |
   | `takenOver` | Why: it looks as if somebody else was using this account. To protect you, we have logged out its phones, and the old password does not work any more. Choose "Forgot password" in the game to set a new one, then answer this letter. | Por qué: parece que otra persona usaba esta cuenta. Para protegerte hemos cerrado la sesión en sus teléfonos, y la contraseña antigua ya no funciona. Elige «Olvidé mi contraseña» en el juego para poner una nueva y después contesta a esta carta. |
   | the same, `child` | … we have logged out its phones. Please answer this letter; after that you connect the phone of {nickname} again with a new code. | … hemos cerrado la sesión en sus teléfonos. Contesta a esta carta, por favor; después conectas otra vez el teléfono de {nickname} con un código nuevo. |
   | Meanwhile | Until this is cleared up, nothing is saved on our server, and gifts, trades, friends and purchases have to wait. You can still log in, download your data and delete the account. | Hasta que se aclare no se guarda nada en nuestro servidor, y los regalos, los intercambios, las amistades y las compras tienen que esperar. Puedes entrar, descargar tus datos y borrar la cuenta. |
   | Last | A person has decided this, not a machine, and people can be wrong. You see it differently? Just answer this letter. Somebody looks at it again, and you get an answer within 14 days. | Lo ha decidido una persona, no una máquina, y las personas se equivocan. ¿Lo ves de otra manera? Contesta a esta carta. Alguien lo mira otra vez y te respondemos en 14 días. |
   | The end | {nickname} can play again · The pause is over: the account works as before, with everything that was there. Thank you for your patience. If it was our mistake, we are sorry. | {nickname} puede volver a jugar · La pausa ha terminado: la cuenta funciona como antes, con todo lo que había. Gracias por tu paciencia. Si fue un error nuestro, lo sentimos. |
5. **What a paused grown-up still sees**, whatever the reason: only the own phones in `GET /v1/sessions`, and only those can be ended; no `lastDay` of the others in `GET /v1/me`. When another grown-up of the family is **not** paused, the export has only the own part: today it tells the exact time of the last move of each child and the time zone. A single parent keeps the full export, it is their right.
   And `DELETE /v1/family/players/:id` answers during a pause as `DELETE /v1/account` does (`whileSuspended`, found by the second look at T-072): today a paused parent can delete the whole family, but not one child. After `takenOver` neither of them.
6. **Console.** `PauseWhy` (`parts/pause-why.tsx`), a `SelectField` in both dialogs: *What do we write to the family?* with *Please choose*, *Play that no person can do*, *A changed app*, *A receipt of another purchase*, *A question about contact with another family*, *Somebody else got into the account*, *No letter: somebody could be in danger*. The hint says what the choice does besides the letter:
   `takenOver` logs out all phones and forgets the password; `danger`: *Only when a letter could harm somebody. Write down who decided it.* `ConfirmDialog` learns `ready?: boolean` (false holds the button back like a missing reason) and lets `children` be a function of `tried`, so that the field can say what is missing. The toast adds *2 letters are on their way.* or *Nobody got a letter: no grown-up of this family has confirmed an address.*
   The note on the page of the player: since when, and why.
7. **Nobody is forgotten.** `GET /admin/api/risk` also returns everybody who is paused, behind the others, the longest pause first, at most 100. The page shows them below the queue as a table *Paused accounts*: name, since when, why, and *Whoever answers us gets a second look within 14 days.* `useCounts` counts only those who are not paused.
8. **The nightly look.** `jobs/risk.ts`, job `risk`, once a day, two statements `INSERT INTO signals … SELECT`; numbers in `BALANCE.trust`, points in `SIGNAL_POINTS`, words in `RULES` and `signalText`:
   - `awake`, 15 points: `active_ms` of at least `longDayMs` (20 hours) on a day of the last eight. `detail` is the day; the same day is written once for each player
   - `phones`, 10 points, grown-ups only: sessions of at least `familiesPerPhone` (4) families on one phone. `detail` is `4 families`; once in 30 days for each player, because this lasts and would otherwise count every night
   One long day alone brings nobody into the queue (40 points), three do.
9. **Documents.** SECURITY 2.8 lists the rules that exist. Three of its examples go, with the reason: *perfect timing* (a careful child has a full score, that is no fault), *impossible luck* (the server draws the luck), *refund loops* (asking for money back is a right; `refunds.md` says "we are on your side"). SAFETY_CONCEPT: step 3 of the first hour names the reason `takenOver`, the row about the family member says what step 5 closes.
   DATA_MAP: both columns, the two new signs, the export. DEPLOYMENT 8, "One player": which reason to choose. README of the server: the row "Support" (T-085).

## Easy to get wrong
- A letter never says who has told us, never names another family, a signal or a colleague, and never holds the words of `reason`. Two families know each other: "somebody complained" would be enough to find out who
- No field for free letters. A console that can write to every family is a gift for whoever steals a session. Answers are written in the mailbox
- `takenOver` for a child: there is no row in `accounts`. Only the sessions of this child and the codes of the family go; the grown-ups stay logged in
- Whoever has the password can ask for the deletion of the account. It waits for 14 days, and the letter about it goes to the owner: do not touch `delete_after` here
- The job never sets `suspended`, and no letter ever leaves without a person. A day may still grow, because phones play offline: so the job looks at eight days every time, and the day in `detail` keeps it from counting one twice. A day that arrives even later is not looked at: a family that comes back from a holiday is no robot
- The pretend server, its tests and the walk (`flows-families.cjs`) press the same buttons. If `apps/server/test/console/pretend.test.ts` (T-087) is there, its calls need `why`, too

## Done when
- [x] `pause.test.ts`: every reason in both languages; two grown-ups, one of them not confirmed; a child; the same pause twice at the same moment → one letter each; the end after `danger` and after a normal pause; `reason` in no letter; after `takenOver` the old password, the old session, an old code and the export are refused, and *Forgot password* works
- [x] Export of a paused grown-up: with a second grown-up without the children, alone with them
- [x] `jobs.test.ts`: 19 and 20 hours, a day that arrives late, two runs, three and four families on one phone, a cleared player who stays cleared for the same day
- [x] The pictures `player-pause`, `player-paused` and the page Risk queue with both lists were looked at (`npm run walk -w @game/admin`), light and dark, on a tablet
- [x] Somebody whose first language is Spanish, or a second agent, has read the letters aloud
- [ ] `npm run check` is green

## Where it stands
All nine steps are built, and the three wishes of the lead: a pause for a whole family, friendships that have ended (90 days), and what others see of somebody who is paused.

**Where it is:** `services/pauses.ts` (one player, a family, letters, locking out), `022_pause.sql`, `letters.ts`, `jobs/risk.ts`, `parts/pause-why.tsx`; tests in `test/console/pause.test.ts` and `jobs.test.ts`. Why: *Decided* in `docs/journal/2026-12-30-a.md`.

**Looked at by 2026-12-30-a:** read, attacked on the embedded database and on a real PostgreSQL, and repaired, each with a test:
- Somebody who was paused already could not be locked out: a colleague had to end the pause and begin it again. Now `takenOver` and `danger` go over any other reason (*Change the reason* on the page of the player)
- A pause of the whole family for a danger gave each grown-up the full export and the right to delete a child. Now nobody has that while there is another grown-up
- When the player whom a danger was about had left, the export of the others named the days on which we had looked again. The line in the log holds the family now (`026_danger.sql`)
- Codes made just before the pause of one grown-up still opened the door, and a child could be added in that second
- A log-in locked the account before the family, a pause the other way round. On PostgreSQL they waited for each other in circles: 40 rounds of `console/pause-storm` were not over after 120 s. No pause was seen to fail, but `tx` gives up after four tries. Log-in, pairing and pause take `families.hold` first now: 100 rounds in 11 s, no circle. The circle of a pause and an order, below, is still there (T-222)
- The letters said "The rest of the family plays on" to somebody who is alone, "got a letter, too" of somebody who did not get one, and at the end of a big pause that all is well while a child was still paused
- The Spanish letters were read aloud as a whole and smoothed: *El motivo* instead of *Por qué*, *programas automáticos*, *en un plazo de 14 días*. A person whose first language it is should still read them once before the release, together with all other letters

**Missing**
- **`npm run check` is not green yet, and only this keeps the task open.** The job *Types, lint, tests, content* on GitHub ran for `ef356094`, which has the last change of this task's code: everything is green except one test, `apps/mobile/test/ui/gestures.test.ts` ("stage/flat/FlatGlobe.tsx" is not in its list). That is T-037, which knows it.
  Next step: when that job is green for a later commit, tick the last box and say `done`
- `console/health.test.ts:136` (T-086) is red by luck: it looks for `550` in the whole log, and in run `66ba7cc4` a random id ended in `550`. It should look for the answer of the mail server as a whole, not for three digits
- After a restored backup, pauses and forgotten passwords that came later are missing: T-298

**Seen from outside** (the lead, 12:24 UTC), three things for this task, because it has these files now:
- **Leafing through the lists is written down, too** (the notice says *every step is written down*): the finished recipe stands at the end of T-085 (`list.players`, `list.orders`, never what was typed). The list of suspicions gets the same line.
- **The trace of a friendship that has ended** holds both ids, since when, ended when and by whom, is kept 90 days like gifts and trades, and stands in `DATA_MAP.md` part E, in section 2 of the notice (en, es) and in the export of whoever is in it.
- **The reason `contact` lets every profile of the other family rest in one step.** Test it with a stranger who has two profiles.

**Seen from outside** (page 2026-12-29-a, by the builder of T-089, 13:03 UTC): since a whole family can be paused in it, `console/support-storm` is red by luck on the real PostgreSQL, in 1 of 6 runs on GitHub (52749844364: `circles()` is 1 in place of 0). The pause holds the grown-up (`players.lockFamily`, `FOR UPDATE`) and waits for the child,
while a purchase is being delivered to that child: the order wants the row of the grown-up for its foreign key `ordered_by`. Nobody loses anything, `tx` begins again. The cure is one word, `FOR NO KEY UPDATE` in `lockFamily` (`services/players.ts`), tried only in memory: 0 circles. I left it alone, because T-106 and T-285 have that file.
T-222 repairs it with all others of its kind, and has a test that brings it about without luck.
