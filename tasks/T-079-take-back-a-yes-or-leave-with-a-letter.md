---
id: T-079
title: Let a parent take back a yes, and leave, with nothing but a mail program
phase: 2
tier: opus
size: M
area: server
status: done
needs: [T-078]
files: [packages/core/src/routes.ts, apps/server/src/db/migrations/006_letters.sql (new), apps/server/src/services/consents.ts (new), apps/server/src/services/farewell.ts, apps/server/src/services/accounts.ts, apps/server/src/services/index.ts, apps/server/src/services/export.ts, apps/server/src/mail/texts.ts, apps/server/src/mail/templates.ts, apps/server/src/mail/index.ts, apps/server/src/routes/auth.ts, apps/server/src/routes/links.ts, apps/server/src/routes/link-texts.ts, apps/server/src/jobs/index.ts, apps/server/test/accounts/letters.test.ts (new), apps/server/test/support/world.ts, apps/server/test/public.test.ts, apps/server/test/adapters/mail.test.ts, apps/server/test/jobs.test.ts, apps/mobile/test/privacy-gate.test.ts, e2e/letters.spec.ts (new), docs/legal/en/delete-your-account.md, docs/legal/es/delete-your-account.md, docs/legal/DATA_MAP.md, docs/legal/RELEASE_CHECKLIST.md, docs/COMPLIANCE.md, docs/SECURITY.md, docs/DEPLOYMENT.md, .env.example, apps/server/src/cli/second-letter.ts (new), apps/server/src/cli/index.ts, apps/server/test/cli.test.ts, apps/server/test/accounts/limits.test.ts, docs/legal/SAFETY_CONCEPT.md, infra/README.md, packages/i18n/src/en/account.ts, packages/i18n/src/es/account.ts]
verify: npx vitest run --project server accounts/ public mail jobs && npx vitest run --project mobile privacy-gate && npm run e2e -- letters
parts: []
---

## Goal
A yes for a child is worth something only when it can be taken back as easily. Two things need a web page of our server, because the phone may be broken, sold or in the hand of the child: the **second letter**, a day after the yes, with a button that deletes the profile of this child (gap G3), and **leaving without the app** (gap G7), which Google asks of every
app with accounts. Whoever can read the letters of an address owns the account: that is the proof here, as it is for a new password.

## Read first
- `docs/legal/en/parental-consent.md` text 3 (word by word) and `docs/legal/en/delete-your-account.md`. `docs/COMPLIANCE.md` section 4.1 (rows 5 and 6), G3, G7. `docs/legal/RELEASE_CHECKLIST.md` 3.7, 10.3.
- `apps/server/src/routes/links.ts` (all of it: page, style, script and policy in one file) and `link-texts.ts`. `apps/server/src/services/accounts.ts`: `forgot`, `reset`, `newLink`. `apps/server/src/services/farewell.ts`: `askForDeletion`, `removeKid`.
- "web pages" in `apps/server/test/public.test.ts`; "tell parents everything" in `apps/server/test/adapters/mail.test.ts`.

## What is there already
- `/link/verify` and `/link/reset`: the token stands behind the `#`, never reaches a log, is taken out of the history at once and goes to the API in a body. The script is one text without templates from outside; language from the browser; `connect-src 'self'`.
- `email_tokens(token_hash, purpose, player_id → accounts, expires_at)`, `purpose` is checked: `verify` or `reset`. `newLink(t, purpose, playerId, lifetime)` is private. `removeExpired` cleans up.
- `forgot(address)` answers at once, works in `background.run`, takes `LIMITS.mail` (four an hour per address): nobody learns who has an account.
- `askForDeletion(session, password)`: 14 days, the right letter (`deletionMail` for the last grown-up, `leavingMail` for one of two), asking twice changes nothing. `removeKid(session, kidId, password)`: at once. Both routes want a proof of the genuine app, which a browser cannot have.
- `jobs.add({ name, everyMs, run })`. `world.token(kind, to)` finds the secret of the newest link in the letters. `config.operator` (T-078). The website and the server have the same address (`DOMAIN`, Caddy), `/link/*` goes to the server.

## Steps
1. **`006_letters.sql`**: `consents.told_at BIGINT` · `email_tokens.about UUID REFERENCES players ON DELETE CASCADE` · the check of `purpose` also allows `consent` and `leave` (drop and add `email_tokens_purpose_check`).
2. **Contract**, all `public`, tokens only in bodies:
   `'POST /v1/auth/consent': { body: { token: string }; reply: { nickname: string; at: number } }` ·
   `'POST /v1/auth/consent/take-back': { body: { token: string }; reply: Ok }` ·
   `'POST /v1/auth/leave-link': { body: { email: string }; reply: Ok }` (always ok, known or not) ·
   `'POST /v1/auth/leave': { body: { token: string }; reply: { deleteAfter: number } }`. Limits by network as beside them. Examples in `BODIES` of `privacy-gate.test.ts`.
3. **Tokens.** `Accounts.link(t, purpose, playerId, lifetime, about?)` (public now) and `Accounts.holderOf(db, purpose, token)` → `{ playerId, about }`, otherwise `token`. A `consent` link lives 30 days, a `leave` link 24 hours. A new `leave` link replaces the older one. Tokens of both kinds are not used up by looking: some mail programs open every link first.
4. **The second letter.** `Consents` in `services/consents.ts`, a field of `Services`. `Consents.remind()`, a job `second letters` every hour: rows with `told_at IS NULL AND at <= now - 24 hours`, at most 200, each in its own transaction. `UPDATE ... SET told_at ... WHERE told_at IS NULL` decides who sends it, so two processes write once. Reader: `given_by`, or the grown-ups who are still there.
   `consentMail(who, { nickname, at, version, link, operator })` with the words of text 3, `more` = the text that was agreed to (`/consent/<version>`, Spanish `/es/consent/<version>`). A test compares it with the document like the first letter.
5. **Take back.** `Consents.takeBack(token)`: child and holder are of the same family, then the erasure of `removeKid` without the password (one private function for both), notice `family`. No second letter: the page says that it is done.
6. **Leave.** In `Accounts` the body of `forgot` becomes one private way for two letters, `writeTo(typed, 'reset' | 'leave')`, each with its own counter (`mail:leave:<hash>`, `LIMITS.mail`); `askToLeave(typed)` is the new door to it. The letter `leaveMail(who, { link, hours })` stands beside `resetPasswordMail`: *"Somebody, probably you, wants to delete
   the account of this address. Open the link and choose \"Delete my account\". Before that nothing happens. The link works for 24 hours. Was it not you? Then there is nothing to do."* `Farewell.leave(token)` is the part of `askForDeletion` behind the password (one private function for both). `keep` also deletes waiting `leave` tokens: an old letter must not begin it again.
7. **The pages.** Same file, same style, two buttons of the same size where something is decided:
   - `/link/consent`: *"On {date} you allowed us to store the game of {nickname}."* · *Everything is fine* → *"Thank you. You can close this page."* · *Take back my yes* → *"Then we delete the profile of {nickname} now: Brumigos, album and garden. Nobody can bring it back. {nickname} can go on playing on the phone, without an account."* → *Keep it* / *Delete the profile*. Done:
     *"The profile is deleted."* A link that is too old: *"This link is older than 30 days. In the game: Family → Grown-ups → Account. Or answer our letter."*
   - `/link/leave` without a secret: one field for the address, then always *"If this address has an account, a letter is on its way."* With a secret: what goes, *Keep my account* / *Delete my account*. Done: *"We delete it on {date}. Until then: log in and choose Keep my account."*
   - Dates in UTC, like in the letters. Everything in English and Spanish, no table and no picture, readable at 320 points and with a screen reader (`role="status"`, focus on the heading after each step).
8. **Texts.** `delete-your-account.md`, "Without the app", both languages: *"Open {{WEBSITE}}/link/leave and type the address of your account. We send you a letter with a link. No reason is needed. If that does not work, write to {{PRIVACY_EMAIL}} from this address."* New date in both heads. DATA_MAP: `told_at`, the life of the links. COMPLIANCE: G3, G7. SECURITY section 2:
   one sentence why these two ways need no proof of the app. Checklist 3.7 and 10.3 name their tests.
9. **Tests.** Letter after a day and only once, also when two processes run; not for a child that is gone; a year later nothing; both languages. Take back: at once, other children stay, second use `token`, link of another family, expired. Leave: unknown address and known address look the same (body, status), one of two grown-ups, *keep* and then the old link, paused account.
   e2e (open the link in a new page as `confirm` in `e2e/support/family.ts` does): leaving, in both languages, with a real letter. The second letter comes a day later, and the server of the browser tests has a real clock: there `page.route` answers for the API, and `letters.test.ts` plays the real way. Pictures of every step.

## Easy to get wrong
- **Nothing happens by opening a page.** Only a button deletes, and the script sends nothing but the harmless look before it.
- Text 3 says *"or simply answer this email"*: `MAIL_FROM` has to be a mailbox that somebody reads. Say so where it is explained (`.env.example`, `docs/DEPLOYMENT.md` 3.6).
- The answer to `leave-link` must not be slower for a known address: all work in `background.run`.
- `history.replaceState` takes the secret away: keep it in the script for the second step.
- Nicknames are from our lists, but they still go into the page with `textContent`, never as HTML.
- A letter to a parent whose child was deleted within the first day would be a shock: the row is gone with the child, so nothing is sent. Test it.
- No *"are you sure? your child will be sad"*. No survey. Leaving is a right (charter E11).

## Done when
- [x] Checklist 3.7 and 10.3 can be ticked: a person with only a mail program takes back a yes and leaves.
- [x] Every sentence of text 3 and of the page "Delete your account" is true. *Compared one by one. "The child can go on playing" since T-068, "or simply answer this email" since the attack (finding 5).*
- [x] A second agent has looked for a way to delete somebody else's child or account, and for a way to learn whether an address is known. *30 December, below.*
- [x] `npm run check` is green. *Part by part, 30 December, 10:20 to 10:40 UTC: types, lint, 1253 tests of the server (1254 on PostgreSQL), 5147 others, recipes, content, backlog.*

**Seen from outside** (page 2026-12-29-a, 03:35 UTC, by the builder of T-078):
- `docs/legal/{en,es}/delete-your-account.md:24` say that with two grown-ups the others keep playing. True only when the second one has confirmed the address: say so
- `apps/server/test/adapters/mail.test.ts:66`: the comment "nobody deletes the address yet" is outdated since T-078
- *Done in the attack on T-078:* until somebody confirms the address, links for a new password come out of the eight a day of the first letter (`isEnough` in `accounts.ts`). `writeTo` has to ask it for both kinds of letters. What stays: a new first letter every 13 days keeps the account

**Seen from outside** (page 2026-12-29-a, 30 December, by the attacker of T-078):
- **`/link/verify` confirms as soon as a page is opened** (`routes/links.ts`, `kind === 'verify'`): the filter of a company that opens every link in a real browser says yes instead of the parent, and an address whose owner did nothing stays for ever. It needs a button like the new pages: *This is my address* / *Es mi
  dirección*. `confirm` in `e2e/support/family.ts` and `openLetter` in `e2e/account.spec.ts` (T-072) then have to press it, and `public.test.ts` says that the script sends nothing before
- **Days in letters are days where the reader lives, no longer in UTC** (step 7 said "like in the letters"): `mailDay(at, reader)` in `mail/texts.ts`. `accounts.account()` returns `tz` for it, `readerOf()` in `letters.ts` makes the reader. A web page knows the day of its own browser: `toLocaleDateString` without a time zone
- A second grown-up who was invited, but has never confirmed the address, can delete a child for ever, at once and with nothing but the own password (`removeKid` in `farewell.ts` asks for no confirmed address). The invitation came from a parent who had confirmed, so this may be right. Decide it when you build the letter
  about it: the parent who said yes for this child should at least hear of it
- `goneMail` now also asks whether others stay (`othersStay`), and "Keep my account" sends a new link only when the last one is dead (`accounts.renewLink`)
- **Decided** (2026-12-29-a, 05:44 UTC): `removeKid` asks for a confirmed address, exactly like adding a child does (`families.ts:163`, answer `emailUnverified`, the sentence of the app exists). It cannot be undone, so it must not hang on an invitation that nobody has answered yet. The parent who said yes for this child gets the letter about it, whoever of the two deleted.
  Nobody loses a right by that: the link in the first letter is one touch away, and the deletion of the own account needs no confirmed address

## Where it stands
**Done, 30 December.** A parent with nothing but a mail program takes back a yes and leaves. Built by one agent, attacked and repaired by another one.
**Works, with tests on both databases:** `006_letters.sql`, the four routes, `services/consents.ts` (`remind`, `look`, `takeBack`, `tellDeleted`), `Farewell.leave` and `eraseMember`, `Accounts.link`, `holderOf`, `endLinks`, `askToLeave`, the three letters, the job `second letters`, the export, `removeKid` with a confirmed address and a letter, the four pages (`routes/links.ts`, `routes/link-texts.ts`) with a pretend browser in `test/support/page.ts`. The tests: `apps/server/test/accounts/letters.test.ts`, `public.test.ts` (*web pages*), `adapters/mail.test.ts`, `accounts/limits.test.ts`.
**In a real browser:** `e2e/letters.spec.ts`, every step of the four pages in both languages, on a phone, on one of 320 points and on a computer, in the dark and with nothing but a keyboard. The pictures were looked at.
**The documents say it:** `delete-your-account.md` in both languages, DATA_MAP, COMPLIANCE (G3 and G7 closed), checklist 3.7 and 10.3, SECURITY section 2, DEPLOYMENT 3.6 and 6.4, `.env.example`, `infra/production.env.example`, `apps/server/README.md`.
Forty-six lines were broken on purpose, one after the other (who gets the letter, when, how often, whose child, how long, the limits, the locks, what a page does by itself): a test noticed each of them. That the buttons sleep for a moment only `e2e/letters.spec.ts` can see, with its double tap.
**Left for others:** T-106 asks the grown-up who stays for a new yes and keeps the proof. T-222 has the circles that are left in the database. T-088 can give the console a button for `consents.writeAgain`. Text 3 says *"or simply answer this email"*, and that answer goes to `MAIL_FROM`: a `Reply-To` with `PRIVACY_EMAIL` would spare the owner
that thought (`config.ts` joins the four values of the operator into one text today, `overSmtp` in `mail/index.ts` would send it). The lawyer reads the texts, and a person ticks 3.7 and 10.3 of the checklist in production.
**The attack** (30 December, by somebody who did not build it). Found and repaired, 1 to 5 each with a test:
1. *A stranger who only knows an address could make us delete a new account.* `leave-link` or `forgot` eight times a day used up the eight letters of an address that nobody has confirmed, the owner got `429` for a new first letter every day, and after 14 days the address was forgotten. Now at most four of the eight can be caused without logging in (`mailDayAnybody`, `accounts/limits.test.ts`).
2. *On PostgreSQL two requests for a link at the same moment left two links that work.* The second letter now waits for the first one (`link`), and `reset` takes the account before its links, so that the two never wait for each other (`accounts/letters.test.ts`).
3. *When the parent who said yes has gone and one of the others takes the yes back with the link, nobody told the rest of them.* Now they get the same letter as after a deletion in the app, and its words are true for both ways.
4. *The job of the second letters and a child that asks its grown-ups something waited for each other in a circle*: one held the account of the parent and wanted the child, the other one the opposite. `remindOf` now takes family, child, account, in this order (`accounts/letters.test.ts`).
5. *"Or simply answer this email. Then we delete the profile" was a promise with nobody behind it.* Whoever reads that mailbox had neither a page nor a command nor a word about what to do. Now SAFETY_CONCEPT section 7 says it (*A parent wants to delete*), and `game second-letter ADDRESS` writes the letter once more when its link is too old. It goes to the address of the account, never to the one above the answer (`consents.writeAgain`, `accounts/letters.test.ts`, `cli.test.ts`).
6. *The app sent new parents back too early.* "Open the link in our letter, then come back" was right until the page behind the link got a button. Whoever came back without a tap read "Perhaps the letter hides among the advertising". `account.letter` in both languages now speaks of the button.
7. *A mail provider that counts clicks would lead every link, with its secret, through a server of its own.* DEPLOYMENT 3.6 and checklist 3.7 say: switch it off.
Accepted, with the reason: whoever has lost the session **and** the password of an address that was never confirmed can still be kept out by a stranger who asks for four letters a day. Such an account is at most 14 days old and has no children, friends or purchases. More letters for it would be more letters into the mailbox of somebody who may never have heard of us.
Repelled: everything else that was tried at the same moment on PostgreSQL, with rubbish, with old, forged and foreign links, and in the tables and logs afterwards. What still waits in a circle there is healed by the second try of `tx` and belongs to T-222, which has the ring in its table.
**Seen in a real browser:** `e2e/letters.spec.ts` 9 of 9, the letter in `account.spec.ts` and `pairing.spec.ts`; all pictures of the four pages in both languages, on the phone and on the small one, and the two screens of the app with their new sentence.
**Seen for real, once, by hand:** the server on PostgreSQL, a real second letter, the letter lost, `game second-letter`, the new link in a browser that speaks Spanish, two taps. One child gone, its brother still there, both links dead, and the phone of the child plays on with all its friends. So the last sentence of text 3 is true as well.

**Decided while building:**
- *Every ten minutes at most 200 second letters*, not 200 an hour: all letters leave through one queue, one after the other. More at once, and somebody who waits for a link to a new password stands behind thousands of them. Fewer in a day (4,800), and a busy day would promise "a day later" and write after three.
- *`Consents` gets the erasure as a function* (`Farewell.eraseMember`): each of the two needs the other. T-106 lets `eraseFamily` call `Consents.keepProof`, and this way that is one more line.
- *The answer to the look says `yours`* besides name and day: the letter also goes to the grown-ups who are left when the one who said yes is gone, and then "you allowed us" would not be true. T-106 needs the same difference for its button. The letter has the sentence of T-106 for them already.
- *The name of the child in the answer to the look is the one of the letter*: already in the language of the account. The page may be open in another language, and a parent has to recognise the child.
- *A letter only goes to somebody who is there to read it*: `given_by`, otherwise the grown-ups who are left, and only with a confirmed address where confirming is asked for. An address that nobody has confirmed was promised that we do not write again. Rows without such a reader wait: they are not marked as told, and they do not stand in the way of the others.
- *Every row is locked behind its family*, like in `removeKid` and `deleteDue`: family, players, everything else. Otherwise a parent who deletes and the job wait for each other in a circle.
- *A letter that asks whether somebody wants to leave is counted for the day, too*, not only for the hour: a stranger who types the address of somebody else must not fill the mailbox for ever. The owner is not locked out: the link lives 24 hours, as long as the counter, so the last of the eight letters works.
- *A link to leave does not confirm the address.* It ends an account, it does not begin one.
- *`Farewell.leave` counts no letter of its own.* Every link was counted when somebody asked for it, one link causes at most one letter, and `keep` ends the link. A counter there would only lock out a parent who has changed their mind four times in the app.
- *`keep` ends all waiting links to leave*: whoever says "I stay" must not lose the account to an old letter that a finger touches weeks later.
- *`removeKid` asks for a confirmed address and writes to the parent who said yes* (decided by 2026-12-29-a, 05:44 UTC, after a finding of the attacker of T-078). When that parent has left, the letter goes to the confirmed grown-ups who are left. Taking back a yes with the link writes no letter to whoever pressed the button, because the page says that it is done. The others who could have pressed it get one (attack, finding 3).
- *The button on the page says "Take back my yes and delete"*, because text 3 of the consent says: choose "Delete". A test keeps the two together.
- *Both buttons of a decision look the same.* No colour says which answer we would like better.
- *Buttons sleep for the first 0.6 seconds of a step.* Many people tap everything twice, and the second tap would land on "Delete the profile", which nobody can undo.
- *The page counts the letters of a new password itself.* A browser does that only for those that somebody types, not for those of a password manager. Then our server said no, and the page called the link dead.
- *When the page cannot reach the server, the reason stands above "Try again"*, where the question would have been, not in red below it.
- *A link that a mail program has cut off gets the same words as one that is too old*, not "try again in a moment".
- *Dates on the pages are days of the browser*, dates in letters are days of the reader (`mailDay`), as the attacker of T-078 found out.
