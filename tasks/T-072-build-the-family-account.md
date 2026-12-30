---
id: T-072
title: Build the family account
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-064, T-066]
files: [apps/mobile/src/features/account/index.ts (new), apps/mobile/src/features/account/AccountScreen.tsx (new), apps/mobile/src/features/account/Register.tsx (new), apps/mobile/src/features/account/Login.tsx (new), apps/mobile/src/features/account/Letter.tsx (new), apps/mobile/src/features/account/Manage.tsx (new), apps/mobile/src/features/account/Leave.tsx (new), apps/mobile/src/features/account/account.ts (new), apps/mobile/src/features/account/Doors.tsx (new), apps/mobile/src/features/account/ChildPage.tsx (new), apps/mobile/src/features/account/FamilyName.tsx (new), apps/mobile/src/features/account/Phones.tsx (new), apps/mobile/src/features/account/parts.tsx (new), apps/mobile/src/features/account/leaving.ts (new), apps/mobile/src/ui/controls/TextField.tsx, apps/mobile/src/ui/surfaces/Row.tsx, apps/mobile/src/ui/shell/Toasts.tsx, apps/mobile/src/features/index.ts, packages/i18n/src/en/account.ts, packages/i18n/src/es/account.ts, apps/mobile/test/features/account.test.ts (new), e2e/account.spec.ts (new)]
verify: npx vitest run --project mobile features/account && npm run e2e -- account
parts: [screens/account, texts/account]
---

## Goal
The family account keeps the game when a phone breaks, joins several phones and makes friends, trades and purchases possible. It is the only place where the game learns an address, so every page says first what it is good for and what is stored. Leaving is
as easy as coming: what we have as a file, one child gone, everything gone, each two touches away.

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/legal/RELEASE_CHECKLIST.md` 3.2 to 3.4. `docs/legal/en/delete-your-account.md` (the words of the buttons).
- `apps/mobile/src/state/session/store.ts` and its test. `packages/core/src/api.ts`: `RegisterRequest`, `PASSWORD_LENGTH`, `DeviceSession`. `apps/mobile/src/App.tsx`: `useFirstScreen`.
- `apps/server/src/services/farewell.ts` (who is deleted when) and `accounts.ts` (`register`, limits).

## What is there already
- `useSession`: `register({ email, password, birthYear, familyCode? })`, `login({ email, password })`, `refresh()`, `logout()`, `family { id, name, members }`, `role`, `emailVerified`, `deleteAfter`, `problem`. **`register` carries the game of the guest into the account. `login` replaces the guest on
  this phone.** `email` (T-067) is only known in memory; leave the address out until that is there.
- Refused by `register`: `notAdult` (under 18 by year; after two of them a phone always gets it for 24 hours), `emailTaken` (the owner gets a letter), `weakPassword`, `code`, `familyFull`. By `login`: `credentials`, and `slowDown` after eight wrong ones in 15 minutes.
- `POST /v1/auth/forgot { email }` always says ok; the letter leads to a page of the server, valid for 60 minutes, that signs out all phones. `POST /v1/account/verification` sends the first letter again, four times an hour and eight times a day (then `slowDown`). Its link works for 72 hours and opens in the browser: **the app does not notice it by itself**, `refresh()` does.
- `PATCH /v1/family { name }` (1 to 30 letters, digits, simple signs; `invalid` otherwise). `GET /v1/sessions` → `DeviceSession { id, platform, playerId, createdAt, lastDay, current }[]`, a grown-up sees all phones of the family. `DELETE /v1/sessions/:id`.
- `GET /v1/account/export` → an object, ten times an hour. `DELETE /v1/family/players/:id { password }`: a child, at once. `DELETE /v1/account { password }` → `{ deleteAfter }`, 14 days later, everybody can go on playing until then. `POST /v1/account/keep`. All of these also work while the account is paused.
- `logout()` sends what is waiting and then empties this phone. **It also empties it when sending has failed.**
- `services.assets.temporary('family.json', bytes)` → `{ uri }`, `services.device.shareFile(uri, 'application/json')` (T-066), `problemText` (T-064), `TextField` (T-023 gives it a `ref` for the next field), `services.device.platform`.
- `nav` parameters: `step?: 'register' | 'login' | 'manage'`, `code?: string` (T-064; a second grown-up comes from `joinFamily`).

## Steps
1. **`account.ts`**, pure and tested: `page({ status, role, problem, emailVerified }, step)` → `'choose' | 'register' | 'login' | 'letter' | 'manage' | 'child' | 'again'`; `yearOk(text)`; `passwordNote(text)` (too short: *how many signs are missing*; nothing about capitals or digits); `emailLooksRight(text)`; `phonesOf(sessions, members)` grouped by
   person, this phone first; `farewellText(family, me)` → `'family' | 'me'` (is there another grown-up?).
   The letter of the server counts only somebody with a confirmed address, and the list of members does not say who has one. So the words for `'me'` name the condition: *"The others keep everything, as long as one of them has confirmed the email address."*
2. **Choose** (guest without `step`): *"Without an account everything works, and the game lives only on this phone."* Then *Make a family account*, *We have one already*, *Join a family with a code* (`joinFamily`), and at the bottom, small, *Delete the game on this phone* (`ask` with `danger`, then `forget()` and `removeGlobe()`).
3. **Register**, one question after the other: (a) what it is for and what is stored, as two short lists, (b) year of birth, number keys, **empty**, without a hint about the right answer, (c) address and password with an eye to look at it, (d) *"I have read the terms of use and the privacy notice"* with an empty box and two ways to `legal`. Only then
   *Make the account*. It takes a few seconds: `busy`. With `params.code` the first page says *"You take a chair in the family that gave you this code."* The code tells no name before it is used.
4. `notAdult`: *"A grown-up has to do this. The game goes on without an account."* and one button back into the game. No second chance on the same page, no "are you sure?".
5. **Letter**: *"We have written to you. Open the link in our letter, then come back."* *"If nobody opens the link, we forget the address after 14 days."* (the server does it: T-078) *I have opened it* → `refresh()`, *Send it again*, and what waits for it: *"Friends, trades, children and purchases start after that. Playing works already."* The page also refreshes when the app comes back to the front.
6. **Login**: is a guest with friends on this phone (`phase === 'playing'` and any creature)? Then before the first field: *"The game of the account comes to this phone. What was found here without it goes away. To keep it, make a new account instead."* Below the button *New password*: `forgot`, then always *"If this address has an account, a letter is on its way."*
7. **Manage**, for grown-ups, as `Rows` in groups:
   - *Family*: the name with a pencil: a touch turns the row into a `TextField` with *Keep it* and *"No real names, please. Others in the family see it."* (gap G15).
   - *Children*: each child → its phones, *Rules* (`safety { playerId }`), *Delete*. *Delete* opens the page `Leave`: what goes away, that it happens at once, the field for the password, *Delete* (`kind="danger"`).
   - *Phones*: person, *iPhone* / *Android phone*, *"last used on {date}"*, *this phone*. Another phone: *Sign out*, after `ask`. Its game stays in the account.
   - *What we have*: *Export* → `askGrownUp()`, `GET`, `temporary`, `shareFile`. *Privacy notice*, *Terms of use* → `legal`.
   - *Leave*: *Sign out on this phone*, *Delete*. *Delete* opens the same page `Leave`: it explains with `farewellText` what happens to the others, the date in 14 days, and that until then *Keep my account* is enough. Afterwards the date is a calm line on top of *Manage*, with the button *Keep my account*.
8. **Sign out**: `await syncNow()`, then look at `useGame.getState().sync`. Not `synced`: `ask` *"The last things from this phone have not reached the account yet. Sign out anyway?"* Say with `tell()` that the game waits in the account.
9. **Child** (`role === 'kid'`): who plays here, *"The account belongs to your grown-ups."*, and *Take this phone from the table* = sign out. Nothing else. **Again** (`problem === 'expired'`): *"This phone is not connected any more. Everything on it is still there."* Grown-up → login with a note that the same address brings everything back; child → `joinFamily`. T-068
   adds *Go on without the account* here.
10. `problem === 'suspended'`: `problemText`, export and delete still work. `importRefused`: a note once, with *Understood*, that the account goes on with its own game.
11. e2e: register with every refusal; the letter (`e2e/support/family.ts` shows how the test server hands it over); login with and without a guest game; second grown-up by code; name; export (file in the `shared` page of the diary); child deleted; delete and keep; sign out offline; phone of a child.

## Easy to get wrong
- **What you want to say after `register` or `login` belongs into `tell()`**: the flags of the account arrive with it, `useFirstScreen` in `App.tsx` then calls `nav.reset('globe')` and this page is gone.
- `Leave` is a page inside of this screen, not a sheet: the explanation has to stay visible while somebody types the password, and *back* is the way to change one's mind.
- A password lives in the component, never in a store, a parameter or a log, and it is emptied after every try. `secureTextEntry`, `autoComplete` `new-password` or `current-password`, `textContentType` alike.
- The exported file contains the address and the days of the children. Write an empty one over it when the page is left: `temporary('family.json', new Uint8Array())` deletes the older version.
- *Delete* is never hidden, never argued with, never followed by an offer. No sad creature on that page (charter E11).
- `emailTaken` must not say *"you already have an account"* as a fact: anybody can type any address.
- Four different limits can answer `slowDown`. `problemText` says how long to wait; do not count down.
- The deletion of a child cannot be taken back and has no 14 days. Say it before the password, not after.

## Done when
- [x] Release checklist 3.2 and 3.4 can be ticked, and every sentence in `docs/legal/en/delete-your-account.md`, "In the app", leads to a button with that name in both languages.
- [x] A test proves that nothing of the password or the address reaches `local`, `secure`, the diary or the console.
- [x] The way guest → account → sign out → login on another phone brings back every friend.
- [x] `npm run check` is green. (30 December, 05:07 UTC, part by part: types of server, console, browser tests and tools, 2,476 tests of app and words, backlog. Red were only files that T-041, T-045 and T-053 have open at this moment.)

## Where it stands
**Finished.** Everything in *Steps* is built and was played by a second person. The kitchen table (T-060) has brought the teacup, so the way of the legal text can be walked, and a test does it in both languages: *the way out has the names that the legal text promises*
in `e2e/account.spec.ts` reads the names in bold out of `docs/legal/<language>/delete-your-account.md` and touches the buttons that are called like that, up to *Keep my account* on another phone. Whoever renames a button or the text turns it red.

- **How it is made:** `AccountScreen` keeps the trail of steps, `account.ts` says which page is right (`page`), where a step leads (`onward`) and what "back" shows (`backward`). Every page is a `Leaf` (`parts.tsx`), which also owns "back". `leaving.ts` holds what empties this phone.
- **Doors to others are open now:** *Join a family with a code*, *Read a new code*, *Add a child* and *Show a code* lead to T-061 (`joinFamily`, `pairPhone`), the rules to T-075, the legal texts to the screen `legal` of T-073.
- **While a family is paused** the server refuses `DELETE /v1/family/players/:id`, although *What is there already* says that it works. The page says so kindly; the change is step 5 of T-088, which owns that file. The whole account can be deleted in a pause.
- **3.2 and 3.4 of the release checklist hold:** `limits`, `family`, `codes`, `orders` and `consent` in `apps/server/test` are green, and the page offers no child before the letter was opened.
- **An app that is closed over the open share sheet** leaves `family.json` in its cache until the page is opened again. One word in `PICTURES` of `services/assemble.ts` clears it at every start; that file belongs to T-097 and T-024 at the moment.
- **Look here first on a real phone:** the keyboard of a small phone on the page with address and password, and the share sheet of *Export*. The browser has neither.

**Looked at by 2026-12-30-a:** played as a drumming child, somebody in a hurry, a grandmother with large letters in Spanish on 320 x 568, somebody who only listens, and a family without a network. Repaired, each with a test:
- "Back" did nothing, once or twice, after registering, signing in or confirming the address. *Our letter is waiting* did nothing for somebody who had also asked for the deletion.
- *Export* wrote its file even when the page had been left meanwhile, and nobody cleaned it up: address and days of the children stayed on the phone.
- A double tap on *Next* was greeted with "Four digits, please". The year 1785 got the same words, although it has four.
- On a small phone the answers to *New password* and to a failed *Sign in* stood outside of the screen, and the pale *Delete* did not say that it waits for a password further down.
- The page number was silent for a screen reader, names were said twice, and nobody heard that a touch changes the name of the family (`Row` has a `hint` now).
- The most frequent refusal in Spanish was cut in the small notes at the top of a 320 phone (`Toasts.tsx`: four lines instead of three).
