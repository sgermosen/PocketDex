---
id: T-316
title: Say each name once in the rooms of the grown-ups, and help whoever has forgotten the password
phase: 2
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 14:47
by: 2026-12-29-a
needs: []
files: [apps/mobile/src/features/account/Leave.tsx, apps/mobile/src/features/account/Letter.tsx, apps/mobile/src/features/account/ChildPage.tsx, apps/mobile/src/features/account/Manage.tsx, apps/mobile/src/features/account/Phones.tsx, apps/mobile/src/features/account/AccountScreen.tsx, apps/mobile/src/features/account/Login.tsx, apps/mobile/src/features/account/Doors.tsx, apps/mobile/src/features/account/NameAndFigure.tsx, apps/mobile/src/features/account/account.ts, apps/mobile/src/features/pairing/Password.tsx, apps/mobile/src/features/pairing/PairPhoneScreen.tsx, apps/mobile/src/features/parents/ChildCard.tsx, apps/mobile/src/features/parents/ReportScreen.tsx, apps/mobile/src/features/parents/doors.ts, apps/mobile/src/features/photo/PhotoScreen.tsx, apps/mobile/src/features/safety/Age.tsx, apps/mobile/src/state/way-back.ts (new), apps/mobile/src/state/forgotten.ts (new), apps/mobile/src/contracts/nav.ts, apps/mobile/src/ui/surfaces/Together.tsx (new), apps/mobile/src/ui/index.ts, apps/mobile/test/way-back.test.ts (new), apps/mobile/test/features/account.test.ts, apps/mobile/test/features/parents.test.ts, apps/mobile/test/features/pairing.test.ts, packages/i18n/src/en/account.ts, packages/i18n/src/es/account.ts, e2e/account.spec.ts, e2e/parents.spec.ts, e2e/pairing.spec.ts, e2e/play-on.spec.ts, e2e/ears.spec.ts, e2e/support/letters.ts (new), docs/UX_BLUEPRINT.md, docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile account parents && npm run e2e -- account && npm run e2e -- parents
parts: []
---

## Goal
Four small things that the second look at the other phones (T-061) found in rooms that were finished already. None of them loses anything, but the first one keeps a parent from leaving, and whoever comes to us has the right to leave as easily (charter, and Article 7.3 of the GDPR).

## Read first
- `apps/mobile/src/features/pairing/Password.tsx`: the same question for the password, built last, with everything that is missing here
- `docs/guides/ADD_A_SCREEN.md`, the sections about screen readers and about the kit

## Steps
1. **`features/account/Leave.tsx`: somebody who has forgotten the password stands before a locked door.** Give the page the quiet button of `Password.tsx`: *I have forgotten it* (`account.login.forgot`), `POST /v1/auth/forgot`, and the sentence that says where the letter is. The field is empty afterwards.
   The page stays open behind the letter, because the new password is typed right here. Both pages want the same few lines: make one hook of them (`use-forgotten.ts` in `features/account`, or beside `services/`), and let `Password.tsx` and `Login.tsx` take it as well if nothing changes for them.
   The sign-in on this phone must survive the new password: read what `POST /v1/auth/reset` does with the other sessions, and say on the page what really happens then
2. **The name is said twice.** `KeeperMedallion label={name}` stands beside the same name in words, so a screen reader says *Little Otter, picture. Little Otter.* Leave the label out wherever the name stands in words beside it (`ChildPage`, `Manage`, `Phones`, `ChildCard`, `ReportScreen`), and look at what the row or card as a whole says.
   In `Doors.tsx` and wherever the picture stands alone it stays
3. **`Letter.tsx`, the note after *send it again*:** a sleeping postman stands beside *A new letter is on its way*. Take `envelope`
4. **One question, asked four times:** *is a screen reader on?* is written in `games/parts/reader.ts`, `features/friends/use-steady.ts`, `features/match/use-ease.ts` and `features/photo/PhotoScreen.tsx`. One hook in the kit serves all of them. Look first whether T-278 (what an iPhone says aloud) has made one already, and leave files alone that a task in work names

## Easy to get wrong
- The answer to *forgotten* is the same whether the address exists or not. Never let the page say more than the server does
- A label that is left out may leave a picture without a name for the finger of T-265: hide the picture from the reader (`decorative`), do not only take the name away
- `Leaf` exists three times (account, pairing, place of the globe) and `Note` twice. T-170 has that on its list, do not begin with it here

## Done when
- [x] A parent without the password deletes a child and the account in a browser test, with the letter in between
- [x] No row and no card says a name twice (`g.heard()` or the ear texts in `.shots/everybody`)
- [x] The verify command is green

## Where it stands
**PAUSED since 30 December, 17:11 UTC: the owner goes on on Saturday, 2 January 2027.** Nobody works here now. Everything is on GitHub, and `npm run check` is green with it (17:29 UTC).

**The very next step is the second look.** It had only read this page and the ear texts. Play it as a tired parent who has forgotten the password (account, login, *Leave*, the overview, in both languages, on small, phone and tablet, with a slow network), then add the line about the proof for T-106 (*Seen from outside*, below), then `done`.

2026-12-30, 17:03 UTC, by 2026-12-29-a.

**Works**, all four steps. The whole files `account`, `parents`, `pairing` and `play-on` are green on a machine of GitHub (`account` and `play-on` once more at 16:49 UTC), the unit tests as well. After that only the row of the letter in `Manage.tsx` changed: the five titles that touch that page were played again here, and are green. The pictures of all pages that were touched
were looked at in both languages, small and on a phone, those of the account on a tablet as well, and the login in the real Android app (`.shots/phone/screen-login.png`):
- Step 2: the picture is silent (`label=""`, which hides it from the reader) in `ChildPage`, `Manage`, `Phones`, `NameAndFigure`, `ChildCard`, `ReportScreen`, in the question about the age (`safety/Age.tsx`) and on the page of a child (`Doors.tsx`, `Child`). It speaks where it stands alone (`Again`).
- Step 3: the envelope stands beside *A new letter is on its way*.
- Step 4: T-278 has made `useReader` in `ui/reader.ts`, and three of the four places took it. `PhotoScreen.tsx` was the last one.
- Step 1: `Leave.tsx` has the quiet button, the question before the letter, the letter, and the way back to the same page.

**Next step:** the fresh eyes play it as a tired parent, see *Not there* below.

What really happened until now to a tired parent on *Leave*: `POST /v1/auth/reset` ends **every** session of this grown-up (`sessions.revokeAll`), also the one on this phone; children and other grown-ups stay signed in.
Back from the mail within a minute they stood on *Come back to the table* and then on the overview; after more than a minute (`AWAY_MS`, the usual case) the rooms are closed and they stood on the globe without a way in sight.

Decisions, with their reasons:
- **A question before the letter goes out**, not a sentence on the page: it says where the letter goes and that a new password signs out all phones of this grown-up, this one too. On the page it would stand in the way of everybody who knows the password, and a quiet button that posts a letter at once is a surprise.
- **The way back is that of T-061** (`createWayBack`): it moved from `features/pairing` to `state/way-back.ts`, because two features need it now. For this letter it waits for the end of the session instead of the confirmed address, and one hour instead of half an hour, because so long the link works.
- **No hook, two functions in `state/forgotten.ts`** (beside `play-on.ts`): the three pages show *busy* and *refused* in three different places, so the lines that they really share are the request, the way back and the words *Look into your mail*.
- **`AccountScreen` keeps which page is open inside of the account**, `Manage` did it until now. So the page is still there when the login stands in front of it for a moment. When the rooms were closed meanwhile, the login gets it by a new parameter: `nav.push('account', { step: 'login', forgotten: { leave } })`. `whose()` and `onScreen()` in `account.ts` decide it, with a unit test for every no.
- **Straight to the login, with the address filled in**, but only when this phone has asked for the letter, also when they had left the page before. A session can also end because somebody has signed out a lost phone from afar: then the page explains it as before and shows no address.
- **Nobody hears of a letter before the server has said who has signed in** (`arriving` in `account.ts`, `newsOf` in `parents/doors.ts`). Seen while playing it with a slow network: a guest who came from our letter, typed the new password and signed in read *A letter for you. We have written to you. Open the link* until `GET /v1/me` had answered. Now it says *One moment...*, or that the postman is asleep, with *Try again*. The pairing page had this rule already, and the overview (`Manage.tsx`) has it now as well, for whoever comes to it from another page in that moment. The store, the rules and *Find a friend* do not have it yet: T-327.
- **No "Welcome back" on this way.** The login says that they will be back where they were, and the page itself shows it. One touch less for somebody who is tired.
- **The password is typed again on *Leave*, also right after the login.** It cannot be undone, the server wants it, and no page hands a password to the next one.
- **The way to a new password lies beside the field, in the same card** (`Together`, new in the kit): the first pictures showed that it was out of sight on a phone of every size just when the password was refused, and always while a keyboard is open. The page keeps field and button in view now. A button in the footer was tried first: on a tablet it is far away from the field, and it comes only after a refusal. `Login.tsx` and `Password.tsx` have the same three lines, because there people forget their password as well. On the login of a session that is over, the words *If nobody has
  opened the link in our letter...* lie in that card too: the button had pushed them below the edge of a phone.
- **A letter that cannot go out is said in the place of the question** (the sleeping postman and the reason), like the good news: below the button it would lie outside of a small screen, and at the field it would look as if the password were wrong.
- **`e2e/ears.spec.ts` types like a person now.** Its page about the year ignores a touch in the first half second (the second half of a double tap), and on a fast machine the test was quicker than that.
- **The invitation of another grown-up (`Password.tsx`) leads back as well**, one line more: it had the same hole when the letter took longer than a minute.
- **Only in memory.** After a new start of the app nobody is led: the page of the grown-ups says that the phone is not connected, as before.

**Seen from outside** (2026-12-29-a, 16:15 UTC, from T-106): one thing is missing under *What stays* in `Leave.tsx` (`account.leave.stays`), both when a child goes and when a grown-up goes. Since T-106 the proof that a grown-up had said yes for a child stays for three years (`consent_proofs`), and the notice, the letter and the page in the browser say so already. One more line in both lists, for example with the picture
of the letter or of the check mark: `account.leave.staysProof`, en *The proof that a grown-up had said yes for a child: for 3 years, without names, with a code instead of the address.*, es *La prueba de que una persona adulta había dicho que sí para un menor: durante 3 años, sin nombres, con un código en lugar de la dirección.* The number is `PROOF_YEARS` on the server; the
table in `docs/legal/README.md`, section 4, wants a row for this place then. Too late for you? Leave it, and T-106 does it as soon as your task is done.

Not there, and why:
- **Whoever asks for the letter on the login page itself** (a guest, or somebody whose session is over already) and stays away longer than a minute is not led back: this phone cannot know when the new password is there. They find *Sign in* where they have found it before.
- **The name of somebody from the story is still said twice** (`ui/game/StoryPlayer.tsx`, `ui/game/Speaker.tsx`, and the big picture in `features/album/SpeciesScreen.tsx`). Those are no rooms of the grown-ups, and `e2e/story.spec.ts` finds the faces by that name.
