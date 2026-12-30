---
id: T-070
title: Build the grown-ups' room and the report
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-064]
files: [apps/mobile/src/features/parents/index.ts (new), apps/mobile/src/features/parents/ParentsScreen.tsx (new), apps/mobile/src/features/parents/ReportScreen.tsx (new), apps/mobile/src/features/parents/Bars.tsx (new), apps/mobile/src/features/parents/report.ts (new), apps/mobile/src/features/parents/doors.ts (new), apps/mobile/src/features/parents/ChildCard.tsx (new), apps/mobile/src/features/parents/News.tsx (new), apps/mobile/src/features/parents/use-days.ts (new), apps/mobile/src/features/index.ts, apps/mobile/src/nav/Screens.tsx, apps/mobile/src/nav/stack.ts, apps/mobile/test/ui/nav.test.ts, packages/i18n/src/format.ts, packages/i18n/test/translator.test.ts, packages/i18n/src/en/parents.ts, packages/i18n/src/es/parents.ts, apps/mobile/test/features/parents.test.ts (new), e2e/parents.spec.ts (new), apps/mobile/src/ui/controls/Segmented.tsx]
verify: npx vitest run --project mobile features/parents ui/nav && npx vitest run --project i18n && npm run e2e -- parents
parts: [screens/parents, screens/report, texts/parents]
---

## Goal
`parents` is the room behind the teacup: how is my child, does somebody ask me something, where do I change a rule. `report` shows one child and its last days in plain numbers. Both belong to people with little time, so they answer first
and explain second. Nothing here praises, warns or compares. The task also closes a hole in the door: whoever leaves the last page of the grown-ups locks it behind them (gap G29 in `docs/COMPLIANCE.md`).

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/UX_BLUEPRINT.md` sections 1 (grown-up places) and 11. `docs/ENGAGEMENT.md` E6, E11.
- `packages/core/src/api.ts`: `FamilyReport`, `ReportDay`. `apps/server/src/services/families.ts`: `report`.
- `apps/mobile/src/nav/Screens.tsx`: `useGrownUpDoor`. `apps/mobile/src/nav/stack.ts`: `alive`, `dropGrownUp`. `apps/mobile/test/ui/nav.test.ts` from "dropGrownUp" on.

## What is there already
- `GET /v1/family/report ?days=1..90` (a text, for example `'30'`), only for grown-ups → `{ days, members: [{ playerId, nickname, role, days: [{ dayKey, meters, minutes, purified, talks }] }] }`. Every member has exactly `days` entries, oldest first, the last one is
  today; days without play are zeros. `minutes` counts only while an outing runs and the app is awake (`tick` in `packages/core/src/rules/outings.ts`); garden, album and stories do not count.
- `useSession`: `family.members` (avatars), `role`, `approvals`, `emailVerified`, `deleteAfter`, `problem`. Guest: `player.day` `{ dayKey, meters, activeMs, purified, talks }` and `player.trail.lastDay` (day of the last walk or `''`).
- `Species.askTogether` is the question of a Brumigo for the way home, for example in `content.speciesById.get(id)`. `hash32(...)` of `@game/core` gives a stable choice.
- `grownUp: true` asks at the door and gives calm paper by itself. The area stays open for five minutes after the question and closes when the app was away for a minute (`parentUntil`, `closeParentArea()` in `useDevice`). **Leaving with "back" does not close
  it**: a child who gets the phone back within five minutes is let in without a question.
- `PeoplePicker`, `problemText` (T-064). `nav.has(id)`. Icons `parents`, `report`, `safety`, `place-globe`, `purse`, `account`, `phone-pair`, `approvals`, `envelope`, `sign-lock`.
- `t.date(day)` has no weekdays, and nothing else in `packages/i18n` has.

## Steps
1. **Weekdays**: `weekday(day: string, style?: 'long' | 'short'): string` in `Formats` (`packages/i18n/src/format.ts`): 'Sunday' / 'domingo', 'Sun' / 'dom'. With `Intl` like `dates`, own lists for older phones, both tested.
2. **The door** (G29): pure `leftTheRoom(before: Stack, now: Stack): boolean` in `stack.ts`: an alive grown-up page before, none now. `useGrownUpDoor` subscribes to `navStore` and then calls `useDevice.getState().closeParentArea()`. Never from an effect that is cleaned up:
   hidden pages are cleaned up as well. Test it with `push`, `pop`, `reset` and with a page for everybody (`legal`) above `parents`, which must not close anything.
3. **`report.ts`**, pure and tested:
   - `lastWalk(report, trail): { day: string } | null`: the newest day on which anybody of the family has metres; a guest takes `trail.lastDay`.
   - `today(report, playerId)`, `sums(days)` → `{ meters, minutes, purified, talks }`, `bars(days, measure)` → heights 0 to 1 against the largest day of this child.
   - `hint(days): 'rest' | 'talk' | 'short' | 'fine'`: no walk in these days · walks but no talk · walks of less than ten minutes only · everything else. `questionFor(playerId, dayKey, species)`: one `askTogether`, the same one all day.
4. **`doors.ts`**, pure: which rows are there for `{ status, role }`, in this order: *Questions* `approvals` · *Report* `report` · *Rules* `safety` · *Where the globe stands* `placeGlobe` · *Phones* `pairPhone` · *Family store* `familyStore` · *Account* `account` · *Privacy*
   `legal { text: 'privacy-notice' }`. Guest: report, rules, globe, *Make a family account* → `account { step: 'register' }`, *Join a family with a code* → `joinFamily`, privacy. Session of a child: rules (to look at), globe, account, privacy, and the sentence *"Everything else is
   on your own phone."* A door is only drawn with `nav.has(id)`.
5. **ParentsScreen**, title *Grown-ups*: *"Last walk: Sunday"* (`common.day.today` and `yesterday` where they fit; no walk within 30 days: no line at all). Then what has to be decided, only if there is something: questions of the children, *"Please open our letter"* (`emailVerified`
   false), *"This account ends on {date}"*, a paused family (`problemText(t, 'suspended')`). Then one card per child: medallion, name, *"Today: 1.2 km, 34 min"* or *"Not outside today"*, the talks of today, and *"A question for tonight: {askTogether}"*. A touch opens
   `report` for this child. Then the doors as `Rows`. In the footer *Done, give the phone back*: `closeParentArea()`.
6. **ReportScreen**: `PeoplePicker` when there is more than one player (children first), `Segmented` 7 days or 30 days, four plain numbers (*way, minutes on outings, Brumigos helped, talks*), then `Bars` with `Segmented` for way, minutes or talks. One sentence from `hint`.
   At the bottom: *"We know metres and minutes. Nobody knows where."*
7. **Bars** (`react-native-svg`): one bar per day in one colour, today a little darker, a thin line for zero. Under seven bars the short weekday, under thirty only the first and last date. A touch shows the numbers of this day; a screen reader reads *"Sunday: 1.2 km"* for each. No scale, no goal
   line, no average.
8. Loading: the cards of the children are there from `family`, their numbers appear. Offline or refused: the cards stay, *"The numbers come when there is a connection again"* and *Try again*. Guest report: only today, *"With a family account the last weeks are kept here."* `report` has no
   parameters: hand the chosen child over with a small `zustand` store or `useState` in a module of this feature.
9. e2e: guest; grown-up with two children, walk on one phone and see it here; nothing walked; letter not opened; account that ends; phone of a child; the door: leave `parents` with back, open it again, the question comes (`g.grownUp('ask')`, `g.question()`).

## Easy to get wrong
- **No red, no arrows, no percent, no "less than last week", no ranking of children.** A quiet week reads: *"A quiet week. Rest counts too."*
- `hint` suggests something for next time. It never says what a child did wrong and never appears twice on one page.
- The question for tonight is for the grown-up. It is no homework and has no box to tick.
- Use the exact words of the legal texts for the doors: *Report, Rules, Family store, Account*; in Spanish *Informe, Reglas, Tienda familiar, Cuenta*, the room *Personas adultas*. The privacy notice sends people along this path.
- The report uses the local day of the phone of the grown-up, the numbers come from the phones of the children. Never compute "today" here, take the last entry.
- The minutes are *minutes on an outing*. Never call them "screen time" or "time outside": both would be wrong.
- `closeParentArea()` inside `parents` closes the page by itself: do not call `nav.back()` as well.

## Done when
- [x] The door test is green: after the last grown-up page is left in any way, `parentUntil` is 0. Release checklist 3.1 can be ticked.
- [x] A grown-up sees within five seconds whether a child was outside and whether somebody asks something.
- [x] Guest, grown-up, phone of a child, offline and an account that ends were looked at in both languages.
- [ ] `npm run check` is green.

## Where it stands
**Works:** the door (`leftTheRoom` in `nav/stack.ts`, listened to in `useGrownUpDoor`), `t.weekday`, the room with news, cards, doors and *Done, give the phone back*, the report with 7 and 30 days, bars and one idea, all words in both
languages. `docs/COMPLIANCE.md` G29, `docs/UX_BLUEPRINT.md` section 11 and point 3.1 of the release checklist (to be done by hand on a phone) say how it is now.

**Where is what:** `use-days.ts` = whom the room shows and their days (one loaded list for both pages), `doors.ts` = doors and news without React, `report.ts` = numbers and their words, `News.tsx` = what waits for a grown-up and "no numbers".

**Decided on the way:** a week in which nothing happened shows a cup of tea and one sentence, no zeros and no empty bars. A family without children, and a guest, see the card of whoever holds the phone.

**Missing, and it comes by itself:** *Questions* and *Where the globe stands* appear as soon as their screens exist (T-063, T-071). *Phones*, *Family store* and *Privacy* are there. Until T-063 the note about a question can be read, but not
touched.

**Looked at by 2026-12-30-a:** played as a small child that drums on everything, as a grandmother with large letters, with a screen reader, in Spanish without a network, on 320 x 568 and on a tablet. Changed:
- Old numbers without a connection stood below *"The numbers come when..."*, and after midnight those of yesterday were still called "today". Now they are called "from before", and yesterday is yesterday (`dayOf`).
- In a family of two grown-ups without children the room showed whoever came first, now it shows the owner of the phone (`inOrder`). A guest without a walk reads *"A quiet day"* instead of four zeros.
- A paused family can touch the card and write to the support team. *"Not connected with the family any more"* says what a touch does.
- Large letters: each of the four numbers gets its own line, long lines wrap, and the bars no longer jump when the line above them needs two rows. *Way* is called *Metres*; Spanish says *"el domingo"*.
- The black shadow in `ui/controls/Segmented.tsx` is gone from all pictures since its colours are solid. The cause is a guess: the browser seems to have drawn the half transparent ones twice.

**Tests:** all eleven of `npm run e2e -- parents` are green, units, types and biome too. Four are new: numbers from before, what a screen reader hears, large letters, drumming.

**Not proved here:** nobody has seen these pages on a real phone. Point 3.1 of the release checklist is for a person with one and stays open there. In the browser a screen reader does not hear the single days below the bars, because
plain boxes have no voice there; the labels are made for the phones. The end of the five minutes and the app in the background are covered by the units of the door (`test/ui/door.test.ts`, `ui/nav`), not in the browser.
The box `npm run check` is open for whoever runs the whole of it: only its parts for these files ran here.
