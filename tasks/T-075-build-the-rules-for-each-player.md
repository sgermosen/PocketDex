---
id: T-075
title: Build the rules for each player
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021, T-064]
files: [apps/mobile/src/features/safety/index.ts (new), apps/mobile/src/features/safety/SafetyScreen.tsx (new), apps/mobile/src/features/safety/Rule.tsx (new), apps/mobile/src/features/safety/rules.ts (new), apps/mobile/src/features/safety/useRules.ts (new), apps/mobile/src/features/safety/rule-book.ts (new), apps/mobile/src/features/safety/PlayerRules.tsx (new), apps/mobile/src/features/safety/QuietHours.tsx (new), apps/mobile/src/features/safety/Ways.tsx (new), apps/mobile/src/features/safety/Money.tsx (new), apps/mobile/src/features/safety/ask-once.ts (new), apps/mobile/src/ui/controls/Slider.tsx, apps/mobile/src/features/index.ts, packages/i18n/src/en/rules.ts (new), packages/i18n/src/es/rules.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, apps/mobile/test/features/safety.test.ts (new), e2e/safety.spec.ts (new)]
verify: npx vitest run --project mobile features/safety && npm run e2e -- safety
parts: [screens/safety]
---

## Goal
One page per player with everything that a grown-up may decide: how long, how far, when, with whom, and whether money can be spent. The defaults are good, so most families come here once. Each rule says in one sentence what it does, and it counts at once.
Title *Rules* / *Reglas*: the legal texts send people to "Family → Grown-ups → Rules".

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/UX_BLUEPRINT.md` section 11. `docs/legal/RELEASE_CHECKLIST.md` line 4.2.
- `packages/core/src/state.ts`: `SafetySettings`. `packages/core/src/player.ts`: `defaultSafety`, `clampSafety`. `packages/core/src/rules/profile.ts`: `safetyUpdate`.
- `apps/server/src/services/families.ts`: `changeSafety` (what happens to a higher monthly limit).

## What is there already
- `GET /v1/family/players/:id/safety` → `SafetySettings` (a child may read its own). `PUT` on the same path takes a part of it and answers with what is valid now. Only grown-ups. The phone of the child is told by itself (topic `safety`).
- Guest: `run({ type: 'safety.update', patch }, { parent: true })`. On the session of a child `parent: true` has no effect, the rules answer `parentOnly`.
- Limits of the rules: `radiusM` 200 to 2000 · `dailyMinutes` 0 (no limit) or 15 to 240 · `outingMinutes` 15 to 60 · `quietFrom`, `quietTo` minutes of the day, equal = no quiet hours, over midnight allowed · `monthlyCapCents` 0 to `BALANCE.limits.monthlyCeilingCents` (3000).
- Defaults of a child: 60 minutes, 20:00 to 7:00, 800 m (ages 4 to 6: 400 m), handshake on (up to 9), trading in the family only. `defaultSafety(ageBand)` gives them.
- `purchases` and `monthlyCapCents` belong to the **whole family**, whichever player is in the path. A lower limit counts at once, a higher one after 24 hours; the reply still shows the old one. `useSession().nextCap` (T-067) says what is waiting.
- `modes: { gps, steps, stroll }`: `gps` only for the profile of a grown-up with a confirmed address (`emailUnverified` otherwise); at least one way to walk stays on. The server wants all three together.
- What a limit does: when the minutes of the day are used up or the quiet hours begin, the sun of the globe sets, the campfire waits and no new outing starts. Garden, album and stories stay open and their minutes do not count (`tick` in `packages/core/src/rules/outings.ts`). Nothing is lost.
- `nav` parameter `{ playerId?: string }`. `PeoplePicker`, `problemText` (T-064). `Slider{ onChange, onDone, spoken }`, `Toggle`, `Stepper`, `Segmented`, `Rows`, `Card` in `apps/mobile/src/ui/index.ts`.

## Steps
1. **`useRules(playerId)`** → `{ rules, state: 'loading' | 'ready' | 'problem', saving, change(patch), error, again }`. Guest: from `useGame().player.safety` and `run`. Signed in: `GET`, then `PUT`. `change` shows the new value at once, sends it, takes over the answer, and puts the old value back when it is refused
   (`toast` with `problemText`). Changes of one page go out one after the other, never two at the same time. Own player: `syncNow()` afterwards, so that the HUD knows it as well. Listen to topic `safety`.
2. **`rules.ts`**, pure and tested: `allModes(rules, mode, on)` (complete object; refuses the last way), `quietLabel(from, to, t)`, `minuteSteps(role)` (children 15 to 240, grown-ups also *no limit*), `freshStart(ageBand)` = `defaultSafety` without the two money fields, `changed(rules, ageBand)` = which ones differ.
3. **The page**: `PeoplePicker` when there is more than one player, starting with `playerId` or the first child. Then groups with a small heading, one `Rule` each: icon, name, the control, one sentence. Write the sentences like these, warm and exact:
   | Rule | Control | Sentence |
   |---|---|---|
   | Time for one day | `Slider`, 15 min | *"After 60 minutes the sun of the globe sets. Garden and album stay open."* No limit only for grown-ups |
   | Time for one outing | `Slider`, 5 min | *"25 minutes, then the campfire. A grown-up can add 15 minutes on the way."* |
   | Quiet hours | two `Stepper`, 15 min, and off | *"From 20:00 to 7:00 the globe sleeps."* |
   | Size of the globe | `Slider`, 50 m | *"The world of {name} ends after 400 m, about 8 minutes on foot."* |
   | Start with two | `Toggle` | *"Every outing starts when a big and a small finger press together."* |
   | Ways to walk | three `Toggle` | steps: *"Counts steps. Asks for nothing else."* · joystick: *"Walks on the map with a finger, for rainy days."* · live map, grown-ups only: *"Shows where you walk. The position stays on this phone."* |
   | Legs that need rest | `Toggle` | *"For children who cannot walk much: the way on the map counts fully. Nobody asks why."* |
   | Trading | `Segmented` | *"Only in the family"* · *"With friends, after a yes from both families"* · *"Off"* |
4. Below, on its own paper, **Money, for the whole family**: `Toggle` *Purchases* and `Stepper` for the limit of the month, 1 to 30 in steps of 1. **These are US dollars, like the cents of the offers** (`docs/DEPLOYMENT.md` section 5), so the number alone would mislead a family in Mexico: below it stands
   `payments.about(cents)` (T-074), *"about MX$197"*. Until T-074 is there, or when the store does not answer: *"in US dollars"*. Switching on asks first with `ask()`: *"Up to how much a month?"* The switch stays off until a limit was confirmed. A higher limit: *"From tomorrow, {time}. Until then about MX$197 count."*
5. `playerId` of a child whose `ageBand` is not `adult`: there is **no row** for the live map, not even a grey one (checklist 4.2). The switch for the live map asks for the permission (`services.location.request()`) only when it is changed on the phone of that very grown-up; for another grown-up: *"The phone asks on the next walk."*
6. *Back to the usual rules for this age*: `ask()`, then `freshStart`. Only shown when `changed` is not empty. Never touches money.
7. Session of a child: the same page to read, controls as plain words, on top *"Your grown-ups decide this. You may ask them."* Take the values from `player.safety` when the network is missing. Guest: no money group (`familyStore` needs an account), no `gps`.
8. e2e: guest; two children with different rules; live map row missing for a child and there for a grown-up; refused change jumps back; higher and lower limit; offline; phone of a child; last way to walk cannot be switched off.

## Easy to get wrong
- Send on `onDone` of a slider, not on every step, and send only the field that has changed. `modes` is the exception: always complete.
- `quietFrom === quietTo` means *none*. A stepper that passes the other value must not switch the quiet hours off by accident: jump over it.
- Never write "limit exceeded", "blocked", "forbidden" or "screen time". The rules are a help, not a punishment.
- New rules count at once, with one exception: the length of an outing is fixed when it starts (`outingMinutes` counts from the next one). A smaller globe or an earlier evening also reaches a child that is outside right now: the sun sets there, nothing is lost.
- Do not offer an own code or password for this page. The door of the grown-ups is the lock.
- The phone of the grown-up keeps no copy of the rules of a child. Nothing about a child is written into `local`.

## Done when
- [x] Release checklist 4.2 can be ticked: no switch for the live map in the profile of a child, in both languages.
- [x] Every change is on the other phone after its next sync, and the page shows what the server answered, not what was wished.
- [x] Money can only be switched on together with a limit (charter E9).
- [x] `npm run check` is green. (Its parts for these files are; the whole is run by the lead.)

## Where it stands
**Built.** `features/safety` is green without a browser, and all eight tests of `e2e/safety.spec.ts` were green together after the last change. The pictures were looked at in both languages, on the phone, the small phone and the tablet.

- `rules.ts` = the steps of the controls · `rule-book.ts` = what is on its way to the server, one letter after the other · `useRules.ts` = guest, child or grown-up · `PlayerRules.tsx`, `QuietHours.tsx`, `Ways.tsx`, `Money.tsx` = the page.
- `Every change counts` is proved with the real server: minutes and size arrive on the phone of the child. Between the real phones of two families nobody has tried it.

**Looked at by 2026-12-30-a:** played as somebody who drums on everything, in a hurry, with the largest letters, with a screen reader, with the left hand, without a network, and with a server that says no. All 14 tests of `e2e/safety.spec.ts` are green, and the pictures were looked at. What was repaired:

- A thumb that scrolled over a slider changed the rule below it. `ui/controls/Slider.tsx` decides after 8 points now, and on the web the page scrolls under it.
- Two quick touches on *Purchases*, *Live map* or *Back to the usual rules* asked the same question twice (`ask-once.ts`).
- With several players the next face showed the old limit until the server had answered. One purse lies behind all of them now (`useRules.ts`).
- A higher limit that the other grown-up has asked for was not known here: the page asks for it when it opens.
- On the smallest phone the times touched the buttons. The word stands above the time there (`Steps` in `Rule.tsx`, also for the limit of the month).
- A screen reader heard every time of the clock as a heading, and in the browser no value of a slider.
- Sentences say "1 hour and 15 minutes" instead of "1 h 15 min". The answers of the questions say what they do: *Yes, the usual rules*, *Allow purchases*.

**Not from here:** T-074 brings `payments.about`; what is to be done in `Money.tsx` then stands in that task. Between the real phones of two families nobody has tried this page yet.

**Seen from outside** (2026-12-29-a, T-071): `apps/mobile/src/features/safety/rules.ts` has its own `METRES_A_MINUTE = 50`. The same number is `BALANCE.movement.familyPaceMPerMin` now, because the page that places the globe says the same minutes: please read it
from there, so that "about 16 minutes" never says two different things about one globe.
