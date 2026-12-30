---
id: T-065
title: Correct what documents and comments say about families, money and typing
phase: 1
tier: haiku
size: S
area: docs
status: taken
since: 2026-12-30 00:00
by: 2026-12-29-a
needs: []
files: [docs/UX_BLUEPRINT.md, docs/SECURITY.md, docs/ENGAGEMENT.md, docs/COMPLIANCE.md, docs/legal/en/refunds.md, docs/legal/es/refunds.md, docs/guides/ADD_A_SCREEN.md, packages/core/src/api.ts, packages/core/src/balance.ts, packages/core/src/rules/trails.ts, packages/content/src/quests.ts, packages/content/src/es/shared.ts, apps/mobile/src/ui/controls/TextField.tsx, apps/mobile/src/ui/game/QrCode.tsx]
verify: npm run legal && npx vitest run --project tools legal-texts && npx vitest run --project content && npm run typecheck
parts: []
---

## Goal
The rules of the game have grown past some older sentences: a jar "of this week", a child that "can ask" for a purchase, a limit "in the currency of the price". Whoever builds a family screen reads these sentences first and builds the wrong thing, and two of them stand in a text for parents. All decisions are
made; this task only writes them down. Best done before T-060 to T-063, T-070, T-074 and T-075.

## Read first
- `docs/legal/README.md` section 4: the date in the head is the version, and it is the same in both languages. Section 5: how we write.
- `apps/server/README.md`, "Decided for everything between families". `packages/core/src/family-quest.ts`.

## What is there already
Why each new sentence is true (look, do not believe):
- A family quest stays until the jar is full. The next one comes in a later week (`nextFamilyQuest` in `packages/core/src/rules/quest-board.ts`).
- `purchases` starts as `off`, the limit at 1000 and at most 3000 (`monthlyCapCents` in `packages/core/src/balance.ts`). The server adds up the cents of the offers, and those are US dollars (`docs/DEPLOYMENT.md` section 5). Nothing makes an approval of the kind `purchase`.
- `modes.gps` is forced to `false` for everybody who is not `adult` (`packages/core/src/rules/profile.ts`).
- In the profile of a child the grown-up always gets the multiplication, never the lock of the phone, because that face may be the one of the child (`isKid` in `apps/mobile/src/state/index.ts`).
- Only commands wait on the phone. A call such as a code, a gift or a purchase is refused with `offline`.
- `apps/mobile/src/services/scanner/CodeScanner.native.tsx` reads codes on Android with our own reader; `pixels.ts` deletes each picture at once.
- `encodeShare(globe)` of `@game/globe` puts the place of a globe into a QR code, on purpose: it goes from screen to camera and never over a network.

## Steps
1. **Documents.** Replace the sentence, leave the rest of the line alone:
   | Where | Today | Afterwards |
   |---|---|---|
   | UX_BLUEPRINT 11, first line | asks for face, finger or code | asks for the face, finger or code of the phone; in the profile of a child, and on a phone without a lock, for the answer to a multiplication |
   | UX_BLUEPRINT 11, `parents` | (played today, metres, last conversation question) | (minutes and metres of today, number of talks, one question for tonight) |
   | UX_BLUEPRINT 12, "No network" | Otherwise: *"The postman is asleep. We keep it and send it later."* | What was played waits on the phone and is sent later, without a word. Only what needs an answer (a code, a gift, a trade, a purchase) says: *"The postman is asleep. Try again when there is a connection."* |
   | SECURITY 6, last sentence | A child's phone shows a small sign whenever location mode is on and when a grown-up looks at the report. | The live map never works in the profile of a child. What grown-ups can see is no secret: the page `family` on a child's phone says it all the time, in one sentence, not only while somebody looks. |
   | ENGAGEMENT E9 | off until a grown-up sets a monthly cap | off until a grown-up switches it on and confirms the limit for a month in the same step (10 US dollars to begin with, never more than 30) |
   | COMPLIANCE 5.4, `expo-camera` | On Android the code of a second phone needs an own reader; until then people type it | On Android our own reader looks at small pictures and deletes each one at once (`apps/mobile/src/services/scanner`) |
   | ADD_A_SCREEN, row `TextField` | Grown-ups only. Children never type | For grown-ups. In a screen for children it appears only after the question for the grown-up |
2. **Purchases and refunds**, "Your limits" / "Tus límites", second and third line, in both languages, with a new date in the head **and** in the line below the title (two places in each file):
   - *"The limit for one month is 10 US dollars at the start, and never more than 30. We count in dollars because prices differ from country to country; the app shows about how much that is in your money. A higher limit starts after 24 hours. A lower one starts at once."*
   - *"Children see no store and no prices, and the game never tells them to ask you for something."*
   - *"El límite de un mes es de 10 dólares estadounidenses al principio y nunca más de 30. Contamos en dólares porque los precios cambian de un país a otro; la aplicación te muestra más o menos cuánto es en tu moneda. Un límite más alto empieza a las 24 horas. Uno más bajo, enseguida."*
   - *"Los menores no ven la tienda ni los precios, y el juego nunca les dice que te pidan algo."*
3. **Comments in code**, nothing else in these files changes:
   - `api.ts`: above `ApprovalKind`: "Nothing makes a `purchase`: children see no store and cannot ask for one (charter E9)." At `FamilyQuestInfo.weekKey`: "Week in which this quest came. It has no end and waits until the jar is full: never show it."
   - `balance.ts` and `rules/trails.ts`: "the weekly family quest" becomes "a finished family quest" (read the lines around it).
   - `quests.ts`: "one per week, for the whole family" becomes "one jar for the whole family, however long it takes"; the same in `es/shared.ts`.
   - `TextField.tsx`: "Only for grown-ups. Children choose names from lists and hold codes in front of the camera; where a code can be typed as well, the question for the grown-up comes first."
   - `QrCode.tsx`, at `value`: "An invitation, a pairing code, the signs of a friend, or the place of a globe (`encodeShare`). A place is only shown in the rooms of the grown-ups and never saved as a picture. Never a name."
4. **One title:** `family-ribbons` is called *"Ribbon Week"* in `quests.ts`, but it has no week. New: *"Tied Together"*. The Spanish title (*Lazos que unen*) is right already.
5. `grep -rn -i "ribbon week\|weekly family\|per week, for" packages apps docs` finds nothing outside of `packages/i18n/src/*/family.ts` (T-060 writes those two files).

## Easy to get wrong
- Other tasks correct their own sentences: the jar and the code of friends in UX_BLUEPRINT 10 (T-082, T-080), the promises of the privacy notice, the consent and the page about deletion (T-068, T-078, T-079), the rows G13, G24, G26, G27 of COMPLIANCE (T-038). Leave them alone. When a sentence of the table is gone already, somebody was quicker: skip it.
- `packages/i18n/src/en/common.ts` has `day.thisWeek`. That word is fine, the report uses it.
- `npm run legal` writes `apps/mobile/src/generated/legal.ts`, which git ignores. Do not commit it.
- Nobody has accepted the refund text yet, so it can be changed in its file. After the first families a new version is a copy.
- No other wording is "improved" on the way: a lawyer reads these texts and needs small differences.

## Done when
- [ ] The verify command is green, and the grep of step 5 finds nothing else.
- [x] Both refund pages have the same new date in all four places.
- [x] Somebody who speaks Spanish every day has it on the list to read (`docs/legal/README.md` section 5): write it into your page of the journal.

## Where it stands
Begun 30 December, 00:00 UTC.

- **Works:** steps 1 to 4: the sentences in UX_BLUEPRINT 11, SECURITY 6, ENGAGEMENT E9 and ADD_A_SCREEN, both refund pages (version 2026-12-30), the comments, the title *Tied Together*, the line for a Spanish reader in the journal
- **Checked:** legal texts 20 of 20 tests, content 88 of 88, types of every package and app, lint of the seven changed code files, the backlog, the grep. The type check of `e2e` and `tools` is red in two files of others that are being
  written right now: `e2e/zz-games-look.spec.ts` (a scratch file of T-034, not in git) and `tools/test/documents.test.ts` (T-115). This task touches neither
- **Next step:** the type check once more when those two are repaired

Decided, and why:
- Two rows of the table were repaired before this task began: UX_BLUEPRINT 12 "No network" and COMPLIANCE 5.4 `expo-camera`. They say something true in other words, so they stay as they are
- The new date is 2026-12-30: the day of the change in UTC, like all times of this backlog
- `rules/trails.ts`: the second half of the same sentence was wrong as well. It said "first the one of this globe, then one that is still missing in the album". The rule and its test ("first to the one that is missing in the album",
  `packages/core/test/quests.test.ts`) do it the other way round, so the sentence says that now
- `TextField.tsx`: the last sentence of the comment ("looks like a form and not like a toy") stays, because only the part about typing was wrong
- The grep still finds two lines on purpose: the page of the journal of 24 December tells how it was, and `docs/research/03-engagement-psychology.md` gives an advice about families, it does not describe our quest
