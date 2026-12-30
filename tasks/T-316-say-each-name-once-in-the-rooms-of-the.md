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
files: [apps/mobile/src/features/account/Leave.tsx, apps/mobile/src/features/account/Letter.tsx, apps/mobile/src/features/account/ChildPage.tsx, apps/mobile/src/features/account/Manage.tsx, apps/mobile/src/features/account/Phones.tsx, apps/mobile/src/features/parents/ChildCard.tsx, apps/mobile/src/features/parents/ReportScreen.tsx, apps/mobile/src/ui/index.ts, e2e/account.spec.ts, e2e/parents.spec.ts]
verify: npx vitest run --project mobile features/account features/parents && npm run e2e -- account && npm run e2e -- parents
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
- [ ] A parent without the password deletes a child and the account in a browser test, with the letter in between
- [ ] No row and no card says a name twice (`g.heard()` or the ear texts in `.shots/everybody`)
- [ ] The verify command is green

## Where it stands
Just started.
