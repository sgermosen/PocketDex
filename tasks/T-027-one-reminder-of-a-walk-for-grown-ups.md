---
id: T-027
title: Let a grown-up ask for one reminder of a walk
phase: 2
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 04:38
by: 2026-12-29-a
needs: [T-028, T-070]
files: [apps/mobile/src/contracts/state.ts, apps/mobile/src/contracts/services.ts, apps/mobile/src/state/device.ts, apps/mobile/src/state/reminder.ts (new), apps/mobile/src/state/index.ts, apps/mobile/src/state/start.ts, apps/mobile/src/services/create.native.ts, apps/mobile/src/services/phone/notifications.ts, apps/mobile/src/services/harness/browser.ts, apps/mobile/src/services/harness/simulation.ts, apps/mobile/src/debug/controls.ts, apps/mobile/src/features/parents/*, apps/mobile/src/ui/controls/Stepper.tsx, packages/i18n/src/en/parents.ts, packages/i18n/src/es/parents.ts, apps/mobile/test/reminder.test.ts (new), e2e/reminder.spec.ts (new), docs/UX_BLUEPRINT.md, docs/ENGAGEMENT.md, docs/guides/ADD_A_SCREEN.md]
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
- [ ] `apps/mobile/test/reminder.test.ts` proves E6: off at first, for grown-ups only, two a week at most, silent after the fourth time. The names of these tests stand in the row E6 of `docs/ENGAGEMENT.md` instead of `T-027`
- [ ] Both languages were looked at, also with the permission refused
- [ ] `npm run check` is green

## Where it stands
**Works:** nothing yet, the plan stands. **The very next step:** `state/reminder.ts` with `test/reminder.test.ts`, then the wiring in `state/index.ts` and `start.ts`, then the card in `parents` and its tray.

**Decided, each with its reason:**
- **The row itself is the switch**, and only its second line (*"Every Saturday and Sunday, 10:00"*, there while it is on) opens the tray. Whoever has had enough of it switches it off with one touch and does not have to find the way through a tray.
  Switched on for the first time it opens the tray by itself: everybody sees at once what was just agreed to, the days, the hour and the very sentence. No second switch in the tray: days are switches already, and no day = off.
- **`request()` is called at every touch of the switch, whatever `status()` says.** Android 13 and newer say "denied" before anybody was asked (`NotificationPermissionsModule.kt`: notifications are not enabled yet). So the sentence about the
  refusal comes only after a touch, or when the reminder is on and the phone has been told to be quiet since. Whoever comes back from the settings of the phone with a yes gets what they had asked for, without a second touch.
- **The wish ends with the one who had it.** When the grown-up of this phone signs out, or the phone becomes the one of a child, the setting goes back to off. Otherwise the next grown-up on this phone would hear a reminder that nobody has asked for.
- **While a walk is running, today is left out as well:** *"a little walk together?"* must not ring in the middle of one.
- **`clock.tz(at?)` knows the summer time of another day.** An hour off would be before eight in the morning, and E6 does not know exceptions. It is one line for the phone, and nobody else has to change.
- **`cancel` also takes a note away that lies on the screen of the phone already.** The plan is written anew whenever the game is opened, so an old *"a little walk together?"* never stays there as a reproach.
- All four old notes go before the first new one is written: when the phone refuses the new ones, nothing old stays behind.
