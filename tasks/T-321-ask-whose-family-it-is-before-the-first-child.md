---
id: T-321
title: Ask whose family it is before the first child goes in
phase: 2
tier: sonnet
size: M
area: app
status: open
needs: [T-106, T-308, T-316]
files: [apps/mobile/src/features/pairing/AddChild.tsx, apps/mobile/src/features/account/Manage.tsx, apps/mobile/src/features/account/leaving.ts, packages/core/src/routes.ts, apps/server/src/routes/account.ts, apps/server/src/services/farewell.ts, apps/server/test/accounts/family.test.ts, packages/i18n/src/en/account.ts, packages/i18n/src/es/account.ts, e2e/pairing.spec.ts]
verify: npx vitest run --project server accounts/family accounts/leaving && npm run e2e -- pairing account
parts: []
---

## Goal
A second grown-up comes into a family with a code. Every grown-up of a family sees how far and how long all its children play, can change their rules and can open their game on another phone. So whoever adds the first child has to know whose family that is, and has to get out of it with one touch when it is the wrong one: a code that went to the wrong mother of the class is enough for that.

## What is there already
- The letter `invitedMail` (`apps/server/src/services/letters.ts`) names the other grown-ups as soon as the address is confirmed, says what they can do and *Then do not add a child, and answer this letter*. The same names stand in the letter to somebody who has an account already (since 30 December)
- `GET /v1/me` has the members of the family with their invented names and figures. *Leave* in the rooms of the grown-ups deletes an account after 14 days (`features/account/Leave.tsx`, `services/farewell.ts`)
- `ask()` and `tell()` of `ui/` draw a question; `features/account/leaving.ts` has every way after which a phone is empty

## Steps
1. **The question.** Before `POST /v1/family/kids`, when this grown-up came in with a code, there is another confirmed grown-up, and none of the children in the family was added by this one: a page with the figures and names of the other grown-ups. en: *This is the family of {names}. They see and change everything about your child, as you do. Is that your family?* es: *Esta es la familia de {names}. Ven y cambian todo sobre tu peque,
   igual que tú. ¿Es tu familia?* Two buttons of the same size: *Yes, that is us* / *Sí, somos nosotros* and *No, not my family* / *No, no es mi familia*. Asked once; the answer is remembered on the server with the account, not on the phone.
2. **The way out.** *Not my family* takes the membership away at once, as long as this grown-up has added no child, bought nothing and has nothing that belongs to others: account, sessions and address are free again, and the game of this phone goes on as a guest (`Game.playOn` of T-068). Whatever cannot go at once goes the ordinary way, and the page says so.
   The others get the letter about a grown-up who has left, without a reason.
3. **The same button** in the rooms of the grown-ups, beside *Leave*, as long as step 2 is possible.
4. **What the server decides stays with the server:** the route refuses with `conflict` when step 2 is not possible any more, also when two phones ask at the same moment.
5. **Look at the doors that got stricter** on 30 December. With an address that is not confirmed yet, these four show the way to the letter (`problems.emailUnverified`) and not *Try again*: no to a friend of a child, the end of such a friendship, logging out the phone of somebody else, more money in the rules.

## Easy to get wrong
- The first grown-up, who has made the family, is never asked. Neither is a grandmother who only plays along and adds nobody
- No word that frightens: nearly everybody who reads this page is in the right family. The figures are large and friendly, the question is short
- Children never see it. It stands behind the question for grown-ups like everything there
- A name is an invented one (*Silver Cloud*). Whoever has forgotten who that is asks at the breakfast table, so *Later* has to be possible without losing what was typed about the child

## Done when
- [ ] Browser test with two phones and the real server: invited, asked, *yes*, child added, never asked again; and invited, *not my family*, a guest again, and the same address makes a family of its own
- [ ] Server tests: the way out with a child, with an order, twice at the same moment, after the address was confirmed
- [ ] Somebody has looked at the page in both languages on 320 x 568 and on a tablet, and somebody who did not build it has attacked it
