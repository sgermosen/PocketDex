---
id: T-027
title: Let a grown-up ask for one reminder of a walk
phase: 2
tier: sonnet
size: S
area: app
status: done
needs: [T-028, T-070]
files: [apps/mobile/src/contracts/state.ts, apps/mobile/src/state/device.ts, apps/mobile/src/state/reminder.ts (new), apps/mobile/src/state/start.ts, apps/mobile/src/features/parents/*, packages/i18n/src/en/parents.ts, packages/i18n/src/es/parents.ts, apps/mobile/test/reminder.test.ts (new), e2e/reminder.spec.ts (new), docs/UX_BLUEPRINT.md, docs/ENGAGEMENT.md]
verify: npx vitest run --project mobile reminder && npm run e2e -- reminder && npm run typecheck
parts: []
---

## Goal
We tell both stores that the app asks for notifications because of "a reminder for a family walk, at the hour you chose. Made on the phone, no push service" (`docs/store/REVIEW_NOTES.md`, `docs/COMPLIANCE.md` row `POST_NOTIFICATIONS`). The
service is there, but nothing in the app uses it: no setting, no screen, no plan. Rule E6 of the charter waits for the proof. Either this is built, or the permission and these sentences have to go. We build it, small.

## Read first
- `docs/ENGAGEMENT.md` rules E6, E7, E10, E11, and rule E6 in `docs/research/03-engagement-psychology.md`: at most two a week, 8:00 to 19:00, on school days not before 16:00
- `NotificationService` in `apps/mobile/src/contracts/services.ts` and `apps/mobile/src/services/phone/notifications.ts`
- `DeviceSettings` in `apps/mobile/src/contracts/state.ts`, `DEFAULT_SETTINGS` and `change` in `apps/mobile/src/state/device.ts`, `news()` in `apps/mobile/src/state/start.ts`
- `ParentsScreen` of T-070 with its rows and `t.weekday(day, 'long')`

## What is there already
- `services.notifications`: `status()`, `request()` → `Permission`; `schedule({ id, title, body, at })`: one note at one moment (epoch milliseconds), the same `id` replaces the older one, a time in the past does nothing; `cancel(id)`
- Notes are not shown while the app is in front. In the browser nothing appears, but `__game.diary().notes` holds every planned note
- `useDevice.getState().change({ ... })` saves the settings on this phone only. `services.device.openSettings()`
- `dayKey(clock)`, `minuteOfDay(clock)`, `t.time(minuteOfDay)`, `t.list(parts)`. `player.trail.lastDay` = the last day with a walk

## Decision
**One reminder, on the phone of a grown-up, off at first, on one or two days of the week, and it falls silent by itself.** Only the next four times are planned, and planned anew whenever the app is opened. Whoever does not open the game any more hears four times
from it and then never again: so it can never call somebody back who has gone. It speaks to the grown-up who has asked for it, in one plain sentence. No Brumigo asks, waits or misses anybody.

## Steps
1. `DeviceSettings.reminder: { days: number[]; minute: number } | null` (`days` as in `Date.getDay()`, 0 = Sunday; default null) with the comment "Reminder of a walk that a grown-up has asked for. Belongs to this phone".
2. **`reminder.ts`**, pure: `nextReminders(reminder, { now, tz }, lastDay?): number[]`: the next four moments, never one in the past, today only when `lastDay` is not today. `planReminders(notifications, moments, text)`: ids `walk-1` to `walk-4`,
   the ones that are too many are cancelled. `hoursFor(days): { from: number; to: number }`: 8:00 to 19:00, or 16:00 to 19:00 as soon as Monday to Friday is among the days.
3. **`start.ts`**: plan anew in `news()`, when `settings.reminder` or `locale` changes, and when an outing ends (event `outing.ended`). Only while `player.profile.ageBand` is `adult`; otherwise everything is cancelled. Inside `quietly(...)`.
4. **The row** in `parents`, below the doors, only when `ageBand` is `adult`: *"Remind me of a walk"*, off or *"Saturday and Sunday, 10:00"*. It opens a tray (`nav.tray`, T-028): seven days as toggles, a `Stepper` for the hour (`hoursFor`, steps of 30
   minutes), *Done*. Suggestion when it is switched on: Saturday and Sunday, 10:00. A third day switches off the one that was chosen first. No day = off.
5. **The permission** is asked in the moment when it is switched on, never before. Refused: *"Your phone keeps us quiet. You can change that in its settings."* with `openSettings()`, and the switch stays off.
6. **The words.** Title `common.word.game`. Body: *"You asked me to remind you: a little walk together?"* · *"Me pediste que te lo recordara: ¿un paseíto en familia?"* Always the same sentence.
7. `docs/UX_BLUEPRINT.md`, section 11, `parents`: one sentence about it.
8. Tests: four moments over a change of the week and of the month, today before and after the hour, today after a walk, off, no day, a school day in the morning; the profile of a child plans nothing and cancels what is there; `planReminders` leaves nothing old behind.
   e2e: switch it on, look at `diary().notes`, walk, look again, switch it off; permission refused (`g.permit` has no notifications: add them).

## Easy to get wrong
- The text is written when the note is planned: a new language needs a new plan
- Summer time: `tz` of today is not `tz` of next Sunday. One hour off until the app is opened once is acceptable; two notes on one day are not
- No word of absence, no number, no name of a child, nothing that begins with "Don't forget"
- Nobody but this file calls `services.notifications`: a pot that is ready or a gift that has arrived is no reason to ring. `tools/test/charter.test.ts` holds that: outside of `services` one single file may contain the word `notifications`, and it lies in `state`.
  So `start.ts` and the screen call functions of `reminder.ts` and do not hand the service over

## Done when
- [x] `apps/mobile/test/reminder.test.ts` proves E6: off at first, for grown-ups only, two a week at most, silent after the fourth time. The names of these tests stand in the row E6 of `docs/ENGAGEMENT.md` instead of `T-027`
- [x] Both languages were looked at, also with the permission refused
- [x] `npm run check` is green

## Where it stands
**Works, everything of the steps:** `state/reminder.ts` (which moments, who may hear them, the plan), called from `state/start.ts`; the row *Remind me of a walk* in `ParentsScreen.tsx`; the sheet `RemindTray.tsx` with its words in `remind.ts`;
`DeviceSettings.reminder`; `g.permit('notes', now, answer)`. Tests: `apps/mobile/test/reminder.test.ts` and `e2e/reminder.spec.ts`. The row E6 of the charter names five of them.

**Different from the steps, and why:** `nextReminders` takes a fourth value, the moment of the last one that rang (kept as `reminders` in the storage of the phone), so that a clock that goes back does not bring two on one day. `createReminders`
listens to the stores itself, so that a test can hold it; `start.ts` has only three lines. While a walk is on, today is left out as well. Days and hour are on the sheet also while it is off, and a touch on a day switches it on.

**Looked at by 2026-12-30-a:** played as somebody who drums, in a hurry, with large letters and big buttons, with the left hand and in Spanish without network. Repaired, each with a test:
- A double tap on the switch moved the hour: the sheet grew upwards and *Later* came under the finger. Now nothing on it moves when it goes on
- Without a chosen day, *Earlier* and *Later* did nothing that anybody could see
- A new phone with the settings of the old one was sent to the settings of the phone, where there is no switch before the first question. The button asks now
- Broken settings on the phone (a day that does not exist, no hour) made the plan search without an end
- For the ear: when a third day sends one away, or a school day moves the hour, the new days and hour are said
- Spanish: *Recordatorio de paseo*. The hour stands beside its question, and the line about school days is there from the start

**Green after that:** the `verify` command (7 tests in the browser), i18n, the tests of the charter, types, biome on these files. `e2e/parents.spec.ts` was green before the last change of the sheet, and its own screen has not changed since.

**Missing:** only the whole `npm run check`, for the lead: `apps/mobile/test/features/rules.test.ts` is red because of `CreatureScreen.tsx` (T-041) and `WardrobeScreen.tsx` (T-045). When it is green, tick the box and `node tools/tasks.mjs done T-027`.
Nobody has seen the note on a real phone: T-099, *System*, "reminder on the next day".

**Checked by the lead, 06:12 UTC:** types of all twelve packages, recipes, content and backlog are green, and all 5,609 unit tests (four were red in the first run because files were just being changed, and green a minute later). `biome` complains about the formatting of three files that others are writing at this moment
(`packages/content/test/never-again.test.ts`, `packages/content/test/words.test.ts`, `tools/test/promises.test.ts`), about nothing of this task.
