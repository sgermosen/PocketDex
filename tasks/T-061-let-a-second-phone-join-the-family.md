---
id: T-061
title: Let a second phone join the family
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-064, T-069]
files: [apps/mobile/src/features/pairing/index.ts (new), apps/mobile/src/features/pairing/PairPhoneScreen.tsx (new), apps/mobile/src/features/pairing/Letter.tsx (new), apps/mobile/src/features/pairing/AddChild.tsx (new), apps/mobile/src/features/pairing/Answers.tsx (new), apps/mobile/src/features/pairing/WhoIsNext.tsx (new), apps/mobile/src/features/pairing/way-back.ts (new), apps/mobile/src/features/pairing/Consent.tsx (new), apps/mobile/src/features/pairing/CodePage.tsx (new), apps/mobile/src/features/pairing/Password.tsx (new), apps/mobile/src/ui/controls/PasswordField.tsx (new), apps/mobile/src/features/pairing/JoinFamilyScreen.tsx (new), apps/mobile/src/features/pairing/ReadCode.tsx (new), apps/mobile/src/features/pairing/parts.tsx (new), apps/mobile/src/features/pairing/joining.tsx (new), apps/mobile/src/features/pairing/pairing.ts (new), apps/mobile/src/features/pairing/adding.ts (new), apps/mobile/src/features/pairing/arrival.ts (new), apps/mobile/src/ui/game/figures.ts (new), apps/mobile/src/ui/index.ts, apps/mobile/src/contracts/nav.ts, packages/core/src/api.ts, apps/mobile/src/features/index.ts, packages/i18n/src/en/pairing.ts (new), packages/i18n/src/es/pairing.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, apps/mobile/test/features/pairing.test.ts (new), e2e/pairing.spec.ts (new), apps/mobile/src/nav/reading.ts (new), apps/mobile/src/nav/door.ts, apps/mobile/src/nav/hooks.ts, apps/mobile/src/nav/index.ts, apps/mobile/src/nav/Screens.tsx, apps/mobile/src/ui/controls/TextField.tsx, apps/mobile/src/services/scanner/repeats.ts, apps/mobile/src/services/scanner/CodeScanner.tsx, apps/mobile/src/services/scanner/CodeScanner.native.tsx, apps/mobile/test/ui/door.test.ts, apps/mobile/test/scanner.test.ts, e2e/place-globe.spec.ts, e2e/support/game.ts, e2e/support/tremble.ts, e2e/support/bars.ts (new), e2e/support/family.ts, packages/core/src/routes.ts, apps/server/src/routes/family.ts, apps/server/src/services/accounts.ts, apps/server/src/http/limits.ts, apps/server/test/support/phone.ts, docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile features/pairing && npm run e2e -- pairing
parts: [screens/pairPhone, screens/joinFamily]
---

## Goal
A child gets its own chair at the table without an address, a password or a name that somebody knows. The grown-up adds the child and agrees to what is stored (`pairPhone`), then the child's phone looks at a code once
(`joinFamily`). It is also the place where the law asks for a real "yes", so nothing here may be quick, pre-filled or nice to skip.

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/legal/en/parental-consent.md` (Text 2). `docs/COMPLIANCE.md` section 4.1 "The way to a yes". `docs/legal/RELEASE_CHECKLIST.md` 3.4 to 3.6.
- `packages/core/src/api.ts`: `CreateKidRequest`, `PairCode`, `DeviceSession`. `apps/mobile/src/nav/invite.ts`. `apps/mobile/src/App.tsx`: `useFirstScreen`.
- `apps/mobile/src/ui/text/LegalText.tsx` and `apps/mobile/src/services/scanner/ScanWindow.tsx` (T-069).

## What is there already
- `POST /v1/family/kids { nickname, ageBand, avatar, consentVersion }` → `MemberInfo`. `ageBand` is `little`, `kid` or `tween`. Refuses `emailUnverified`, `familyFull` (eight children). The name must come from the lists: `nickname(seed)`.
- `POST /v1/family/players/:id/pair-code` → `{ code, expiresAt }` for the phone of a child. `POST /v1/family/invite { password }` → the same for a second grown-up; refuses `credentials` (the own password, since 30 December) and `familyFull` (four). A code has eight signs, works once and for
  ten minutes; a new one replaces the old one. **Both kinds look the same, and the wrong kind is refused with `code`.** After five wrong tries a phone waits ten minutes (`slowDown`).
- `useSession`: `pair(code)` (child), `register({ ..., familyCode })` (grown-up, T-072), `refresh()`, `emailVerified`, `family`, `role`. `POST /v1/account/verification` sends the letter again, at most four times an hour.
- `GET /v1/sessions` → `{ id, platform, playerId, createdAt, current, ... }[]`, a grown-up sees all phones of the family. The notice `{ t: 'notify', topic: 'family' }` comes when somebody has joined, once `/v1/ws` exists.
- `pair` brings the game of a guest into the account (friends, album, way). Name and figure are those of the account. When the account has already played, its own game counts (`problem: 'importRefused'`).
- `inviteLink(code)`, `codeFromLink(text)`, `familyCode(typed)` from `nav/index.ts`. A link `mirabrilla://join?code=...` opens this screen with the code after the gate, also from the camera app of the phone.
- `LEGAL[language]['parental-consent']`: `blocks` with `{nickname}` and two boxes, `version`. `LEGAL` in `apps/mobile/src/generated/legal.ts`.
- `QrCode{value, size, label}`, `services.device.keepAwake(on)`, `t.time(minuteOfDay({ now, tz }))`, `AIDS`, `BODY_SIZES`, `SKIN_TONES`, `HAIR_STYLES`, `HAIR_COLORS`, `ELEMENT_COLOURS`.

## Steps
1. `pairPhone: { component: PairPhoneScreen, presentation: 'full', grownUp: true }`, `joinFamily: { component: JoinFamilyScreen, presentation: 'full', grownUp: true }`. New text area `pairing`, listed in both `index.ts` of i18n.
2. **`pairing.ts`**, pure and tested: `pairStep({ status, role, emailVerified, family }, kid?)` → `account | notHere | letter | who | code`; `randomLook(seed): AvatarLook` with **`aid: 'none'` always**; `split(code)` = `ABCD EFGH`;
   `arrived(before, now, playerId)` → the new session or null; `freeChairs(family)` → `{ adults, kids }`.
3. **PairPhone, the first page** depends on `pairStep`: guest → *"First you need a family account"* → `account { step: 'register' }`. Session of a child → *"This works on the phone of a grown-up."* Address not confirmed →
   *"Please open our letter to {email}."* with *I have opened it* (`refresh()`) and *Send it again*. (`email` comes with T-067; until then leave the address out.) Otherwise: one row for each child with *Show a code*,
   *Add a child*, *Invite a second grown-up*. No free chair: the row stays and says so.
4. **Add a child**, three pages, back always possible: age (three cards with `common.ageBand.*` and one sentence each), then name and figure (medallion of 140, one dice for the name, one for the figure, *"{name} can change both later on
   the own phone."*), then the consent.
5. **The consent**: `<LegalText blocks values={{ nickname }} ticked onTick ...>`. Both boxes start empty, also after going back. Two buttons beside or below each other **of the same size and look** (`kind="secondary"`): the texts are given in
   `parental-consent.md` behind "Buttons": *I agree* (sleeps until both boxes are ticked) and *Not now, play without it*. Send `consentVersion: LEGAL[language]['parental-consent'].version`. `invalid` means that this text is not the newest one any more (T-078): *"This text has changed. Please update the game first."* Then `refresh()` and the code page. No other question
   is hidden in here: friends, trades and purchases stay off and have their own place in the rules (T-075).
6. **CodePage**: `QrCode` with `inviteLink(code)`, below it the letters in two groups of four, *"Works until {time}"*, three small pictures: open the game on the other phone, *We already play* on the first page, hold it in front of this code. `useAwake()` (T-025; until then `keepAwake(true)`, off in the cleanup). Every five seconds `GET /v1/sessions` (child) or `refresh()` (grown-up, one more member), and at once after the notice. Arrived: *"{name} sits at the table."* and one button *Done*. Time over: the picture falls asleep, *New code*. Nothing runs down or blinks.
7. **JoinFamily** asks first **"Who will play on this phone?"** with two big cards. *A grown-up* → with a code `nav.push('account', { step: 'register', code })`, without one `nav.push('account')`: there they can also sign in. *A child* goes on. This question saves one of the five tries, because nobody can see from a code for
   whom it is.
8. Child: with `params.code` show the letters and *Join the family*. Without: `ScanWindow` (only `codeFromLink` counts; another code: *"This is a different picture. Look for the one under Phones."*) and a `TextField` (big letters, no suggestions, `familyCode`). Never join
   by itself, not even after a scan: the last touch belongs to a person.
9. Say before joining what happens to the game on this phone: *"What was found here comes along."* A phone that belongs to a family already (`status === 'signedIn'`): *"This phone sits at the table of {family}."* → `account { step: 'manage' }`.
10. After `pair(code)`: did a guest play here before and does the account look different? Then ask with two medallions *"Who do you want to be?"* and run `profile.update { nickname, avatar }` for the old one. Then `closeParentArea()` and
    `nav.reset(player.flags[ONBOARDED_FLAG] ? 'globe' : 'welcome')` (`ONBOARDED_FLAG` from `@game/core`). For a paired child without the flag, `welcome` begins with the keeper and skips the question for the age (T-030).
11. `e2e/pairing.spec.ts` with two phones: letter not opened yet; add a child up to the code; the child's phone scans, joins and appears on the first phone; typed code; wrong code; code of a grown-up on the child's way; no camera; a guest with a friend
    keeps friend and figure. Pictures of every page in both languages, consent also at 320 points.

## Easy to get wrong
- **Everything that you want to say after `pair` has worked: say it with `tell()` or a toast, not on this page.** If the account has played before, the flag arrives with it and `useFirstScreen` in `App.tsx` calls `nav.reset('globe')` in the same moment.
- Keep name and figure of the guest **before** you call `pair`.
- `aid` (glasses, hearing aid, wheelchair) is never rolled by a dice: it is a person, not a decoration. The child or the grown-up chooses it later in `welcome` or `wardrobe`.
- Never write a real name into a hint or an example. There is no field for one here at all.
- Do not call `POST /v1/family/kids` twice: `busy` on the button, and after an unclear answer (`timeout`) first `refresh()` and look whether the child is there.
- The clock of the server decides about `expiresAt`. If the time is over on this phone but the other one still gets in: fine.
- A code is never written into a log, a toast or a link that is shared. `shareImage` has no place here.

## Done when
- [x] A test proves: no request leaves the phone before both boxes are ticked and *I agree* was touched, and it carries the version of the text.
- [x] Two phones find each other by picture and by typing; a wrong code costs one try and says what to do.
- [x] After joining, the way of *My game was here before* and of a fresh phone both end on the right screen.
- [x] Release checklist 3.4 to 3.6 can be ticked for the app side. `npm run check` is green.

## Where it stands
**Seen from outside** (2026-12-29-a, 10:25 UTC): `pairing.join.comes` says *"and this one waits"* now, *y esta espera*. Since T-068 (done) the game that does not go on stays on the phone (`game.left`) and comes back when nobody is signed in any more; before, it ended.
→ Read and seen in both languages on all three sizes: it fits, and it is true.

**Found by `everybody` (T-104, 30 December):** `joinFamily`, `pairPhone`: nothing is wrong, also with letters of 2.0 on 320 x 568 in both languages.
→ Once more after all repairs (12 tests, 11:54 UTC), and it now also walks through the code, the reading and the ages: nothing is wrong.

**Seen from outside** (2026-12-30-a, 12:15 UTC, `.shots/everybody/ears-en.joinFamily-code.txt`): in a browser the code is heard as eight headings, *A*, *B*, *C* and so on. A phone is fine, because the tiles lie in one `accessible` view. In `Letters` (`features/pairing/parts.tsx:200`) `accessibilityRole="text"` becomes no role at all on the web, so its name is lost;
`accessibilityRole="image"` says `spelt(code)` on all three. Then the two lines with `T-061` in `WAITS` of `e2e/everybody.spec.ts` go away, and `npm run e2e -- everybody -g "ears only.*@(joinFamily|pairPhone)"` proves it.
→ Repaired 12:38 UTC, exactly so: `img "A B C D, 2 3 4 5"` on both screens and in both languages. The two lines are gone, and *ears only* is green without them.

**Seen from outside** (2026-12-29-a, 13:55 UTC, from the lane of T-062), nothing to do: the window of the camera shows a phone with a code in its picture now and then (`services/scanner/Example.tsx`), also on your page. On low phones with larger letters it leaves out the small camera above the reason, so *Open the camera* is seen at once
(95 % of it on 360 x 640 with letters of 1.3, before a third). Five of your tests were played with it from 13:29 to 13:49: green.

**Looked at by 2026-12-29-a** (30 December, somebody who had not built it): played with two phones, attacked, and repaired. What was wrong stands below, each with its reason.

**Works**, on both phones and in both languages. All 16 tests of `e2e/pairing.spec.ts` are green with the last change (30 December, 13:25 UTC on a machine of GitHub; *with a full table* was red there because of a race in the test itself, and is green since 13:26). Everything else that reads a code or types a password is, too:
`account`, `friends`, `play-on`, `coop` (45 tests, 13:41 UTC), `place-globe`, `scanner` (with the change of the scanner), `family-phones`, and `everybody` and `sizes` for both screens (16 tests, 13:28 UTC, now also with the page of the password). The sixteen play the whole way with two phones (picture, typing, a guest whose game comes along, a second grown-up, a disconnected
child that comes back), everything that can go wrong on it (no account yet, a letter that was not opened, a password that is wrong or forgotten, a code that is too old, a wrong code, a lost answer, no network, a full table, the wrong phone, a finger that touches everything twice), and the whole way once more
with the largest letters and big buttons on 320 x 568.
**Every picture was looked at** on a small phone, a phone and a tablet, and every page also with the bars of eight real phones and on three that fold (closed, square, like a book): what can be touched stands above the lower edge. Two exceptions: the consent is read to its end anyway, and *Or type the letters* (see
"Most phones show one way at a time"). All 29 states were laid out a second time as a real phone does it (`unlikeOnAPhone`, on 320 points with letters of 2, on 360, on 390 with 1.3, and on a tablet): nothing is different. The first page of both screens was also seen in the real Android app, on an emulator.

**On phones of 640 points** (cheap Android phones, one that folds) two buttons at the lower edge covered the sentence below the window of the camera. T-062 has repaired it (`useFreeWindow` in `ScanWindow.tsx`, 12:20 UTC), and it was looked at again on all eight phones.

**Missing, and only a hand can find it out:** nobody has held two real phones side by side yet. That is line S4 of the sheet in [`apps/mobile/README.md`](../apps/mobile/README.md#the-sheet). Look there also: does the camera find the picture on a screen that is turned down in the evening, does the
way back come after the mails (`AppState` of a real phone, not of a browser), and does a parent need more than two minutes for a new child?
What speaks for the picture: two tests photograph it on the screen of the first phone and give it to the decoder that the Android phones use, and another decoder read all ten screenshots, also blurred, with grain, and with 12 % of the light. That was calculated, not
seen by a camera.

**Decisions of the second pair of eyes** (30 December, somebody who had not built it; each of them has a test)
- **A second touch at the same place decides nothing** (`FirstMoments` in `Leaf`). Whoever touched *Add a child* twice had chosen an age without seeing the question, *Next* twice was *Not now*, and a child's touch opened the question for the camera.
- **One misread letter costs one letter.** The field came back empty after a wrong code, and nobody said that seven or nine letters are not a code. The letters stay now, the page of a wrong code that was **typed** asks first whether every letter is
  the same, and *Next* leads on when the whole code stands there already.
- **A code that the server has refused is not sent again** (`refused` in `ReadCode`). The camera still points at the old picture when somebody asks for another one: it jumped back at once, and each jump was one of the five free tries.
- **The question at the door waits while another phone reads the code** (`useUndisturbed` in `nav/`). The rooms of the grown-ups stay open for five minutes and a code works for ten, so *Is a grown-up still here?* lay on the picture that the other phone
  was looking at. It comes as soon as somebody goes on.
- **A grown-up who comes back from the page of the account hears *Hello*.** It said *The code is for the other phone*, as if somebody held the wrong one.
- **Who came in with the last code is said before there is a new one** (`Arrival.remember`): "New code" forgot about them, and they counted as somebody who has always been there.
- **A full table says so before three pages are filled in**, also behind *Add a child* on the page of the account.
- **Four-year-olds hear *Who do you want to be?***: it is the one page of this way that belongs to the child.
- **Until somebody has answered it, the child stays who it was** (`become` in `joining.tsx`). An app that was closed on this page opened with the name and the face from the table, nobody had asked, and no dice ever finds a lost name again.
- *Go on with the other phone?* asks grown-ups only: the server calls every child's address confirmed.
- **"Back" is no trap while the camera still points at the code** (`LastCode` in `ReadCode.tsx`). A real camera reads a picture several times a second, the one of the tests only when it is told to: so nobody had seen that "back" and *Another code* led forward again at once.
  A code leads on by itself the first time. After that the page says *This is the code from before*, and *Next* leads on. The same for a grown-up who comes back from the page of the account.
- ***Not now* is an answer for the scanner as well** (`goOn` in `services/scanner/repeats.ts`). Whoever said it to *Put the same globe on this phone?* got the same question again as long as the camera saw the code, for ever: while a question lies above the camera it reads nothing, and
  afterwards every code counted as a new one. The test is in `e2e/place-globe.spec.ts`.
- **Most phones show one way at a time: the camera, and a button to the field** (`BOTH` and `ALL` in `ReadCode.tsx`). A real phone has a bar at both ends, together up to a hundred points, and a browser has none: on phones of 360 x 740 and 360 x 780 and on a small iPhone
  *I have an account* lay below the edge, and with *Next* the field as well. What counts now is what the bars and larger letters leave (`free` in `parts.tsx`). Only a tablet has room for all of it when a second grown-up reads. When the camera has seen the code from before, three ways are left and two
  places at the edge: *Or type the letters* waits above them then, on low phones below the edge, because the camera has just shown that it works. `belowTheEdge` in `e2e/support/bars.ts` looks for the same on any page.
- **Whoever comes back reads once that nothing was lost.** After "back" the shorter sentence stands there: the long one pushed *This is the code from before* below the button.
- **A code for another grown-up needs the password of whoever invites** (`Password.tsx`; asked for by the look at everything that protects a child, see *Seen from outside* at the end). Whoever joins with it may do everything, so a phone that somebody has lent or left on a table is not enough.
  Every new code asks again: after ten minutes somebody else may hold the phone, and the password is kept nowhere. A wrong one is emptied; after a broken connection what was typed stays. Whoever still comes in with the first code while this phone asks for the next one is noticed at once, and the
  new code does not push that good news aside.
- **The way to a new password stands below the field, in sight on every phone.** People stay signed in for months, so many have forgotten it. That is why small phones have no picture on this page. The letter goes to the address of the account; the new password ends every session, also the one of
  this phone, and *Sign in again* leads straight to the fields now and no longer over a second page that says the same.
- **A new password forgives the wrong guesses at the old one** (`clearEverywhere` in `apps/server/src/http/limits.ts`). Whoever tried six old ones, read our letter and typed the new one was told to wait for a quarter of an hour.
- **`PasswordField` lies in `ui` now**, because features never import each other: the pages of the account and this one use the same.
- **`settled()` in `e2e/support/game.ts` waits only for shields that somebody can see.** A page that sleeps below another one keeps its own, and a test waited for it until its time was over.

**Decisions of the one who built it**
- **Both phones ask the same question.** *Who will play on the other phone?* here, *Who will play on this phone?* there. So the list of children is a row of answers and not an administration.
- **`pairPhone { add: true }`** (new in `contracts/nav.ts`) begins with the new child: whoever touches *Add a child* somewhere else does not have to touch it a second time.
- **The number of chairs stands in `FAMILY_CHAIRS` in `packages/core/src/api.ts`.** It lived only inside of the server (`families.ts`), and the phone has to know it to say "all chairs are taken" before somebody has filled in three pages.
- **After a lost answer nobody adds a second child** (`adding.ts`): we ask the server who is there, and look before we ask again. Going back leads to the list then, because the child may be on it.
- **The dice also roll the skin** in `randomLook`, unlike the ones of the welcome: there somebody rolls about themselves, here a parent looks for a face that resembles a child who is not in the room. Helpers, a bald head and a headscarf never come from a dice.
- ***Not now, play without it* leads to the list with one sentence** that says what happens now: nothing was stored, and the other phone can play right away.
- **A second grown-up reads the invitation on the same page as a child.** The task sends them to `account` without a code, and from there *Join a family with a code* leads back here: a circle in which nobody could ever type the code. *I have an account* leads to signing in.
- **A code that was read is always shown once more**, also after a scan and after a link from outside: *Is this the code on the other phone?* That is the protection against a link that a stranger has sent.
- **What ends is said before joining, not afterwards**: only when the child already has a game on another phone, that one goes on and the one of this phone waits (T-068). The note stands there only when a guest has something to lose.
- **For a child of 4 to 6 joining switches on *Read to me***, because the welcome skips the question for the age that does it otherwise.
- The figures for the ages are in `ui/game/figures.ts`, and the welcome (T-030, beat 2) takes them from there as well: people find themselves again.
- **As long as nobody is at the table, both phones show the same picture and the same two cards** (`Answers.tsx`): a child, a grown-up. Whoever has seen them on the first phone knows them on the second one. With children at the table, their own pictures are the answers, and
  *Add a child* and *Invite another grown-up* become two rows below them.
- **Pages with little on them stand in the middle.** Only what grows while people look at it begins at the top: the code, and the window of the camera. On a tablet pictures, cards and letters are larger, because it lies on the table and not in a hand.
- **Where there is room for one way only** (`ReadCode.tsx`), the window of the camera has the button *Or type the letters* at the lower edge, and the field stands on a page of its own between title and keyboard. "Back" leads from the field to the camera. At first both stood on
  one long page there, and nobody without a camera would have known that it works by hand, too. Who has typed a wrong code comes back to the field and not to the camera. A finger in the field counts as this choice, too: the keyboard of a browser makes the window itself
  smaller, and the field would vanish under the finger.
- **With large letters every phone is a small one** (`useRoomFor`): pictures give way to words, and what stands side by side stands below each other as soon as there is no room for two columns (`useCrowded`, now in `ui/index.ts` for everybody). `everybody.spec.ts`
  sees only the first page of a screen, so *two people with weak eyes find each other* walks through all of them with letters of 2.0 on 320 x 568.
- **The cards of a page are lined up, with figures of the same width and as few words as possible**: a tired parent sees the picture first, then the bold word, and often nothing else.
- **Whoever had to look for our letter is led back** (`way-back.ts`). The rooms of the grown-ups close after a minute in another app, and a letter takes longer than that: people came back to the globe, had done everything right, and nothing said how it goes on.
  Now a question comes to them, *Go on with the other phone?*, within half an hour and only when no page of the grown-ups is open. It asks `grownUpsInside()` and not the clock: signing up sets a wrong clock right in the middle of a page, and the
  question once lay over the page that it wants to lead to.
- **While an answer is on its way, "back" does nothing**: whoever went away would never hear whether the child sits at the table. On *Who do you want to be?* there is no way back at all: the phone has joined already.

**The checks:** on GitHub, c8609e1 has the last change of this task (13:50 UTC: types, lint, 7127 tests, recipes, content, backlog, privacy). One test is red in it, `ui/gestures.test.ts`: it wants to know the other way for the new tap in `stage/flat/FlatGlobe.tsx`, that is the unfinished T-037. 92f32ad was green
altogether (12:26 UTC), before the password. 3.4 to 3.6 of the release checklist are proved by *first an account, then an opened letter* and *nothing leaves the phone before a real yes* in
`e2e/pairing.spec.ts`, and by `apps/server/test/accounts/consent.test.ts`.

**The very next step:** nothing in the code. Two real phones side by side, line S4.

**Seen from outside** (2026-12-30-a, 12:24 UTC), please before you say `done`: **an invitation for a second grown-up asks for the password of whoever invites**, as `DELETE /v1/family/players/:id` does. Everything around it is built since 12:20: every other grown-up with a confirmed address gets a letter when somebody joins, and until the new one has
confirmed an address nothing about a child can be changed (`families.ts`, `accounts.ts`). The recipe: `packages/core/src/routes.ts` gives `POST /v1/family/invite` the body `{ password: string }`; `apps/server/src/routes/family.ts` reads `z.strictObject({ password: givenPassword })` and calls `accounts.needPassword(session.playerId, body.password)`
before `families.invite(session)`; `features/pairing/CodePage.tsx` makes its code as soon as it opens, so for a grown-up as guest `PasswordField` (`features/account/parts.tsx`) comes first, as in `features/account/Leave.tsx`. Who sends it today: `e2e/account.spec.ts`, `e2e/friends.spec.ts`, `e2e/support/family.ts`, 16 test files of the server, `packages/core/test/charter.test.ts`.
Test: without a password or with a wrong one there is no code. Small, in the same file `packages/core/src/api.ts`: `level` of `PartyMember` is always 0 since 11:40 and no page shows it, it can go.
→ Built 13:05 UTC, by this recipe. On the server a missing or empty password is *invalid*, a wrong one *credentials*, both leave no code and harm no earlier one, and the wrong ones count together with those before a deletion (`apps/server/test/accounts/family.test.ts`, `limits.test.ts`). `Phone.invite()` and `invite()` in `e2e/support/family.ts` ask for a code in all tests.
In the app: *a phone that lies around invites nobody* and *whoever has forgotten the password* in `e2e/pairing.spec.ts`. The level of a `PartyMember` is gone. `SECURITY.md`, `SAFETY_CONCEPT.md` (a row of its own in section 3) and `UX_BLUEPRINT.md` say it.
