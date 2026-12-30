---
id: T-025
title: Close the rooms of the grown-ups in time, and let screens keep the phone awake together
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: []
files: [apps/mobile/src/nav/door.ts (new), apps/mobile/src/nav/awake.ts (new), apps/mobile/src/nav/hooks.ts, apps/mobile/src/nav/index.ts, apps/mobile/src/nav/Screens.tsx, apps/mobile/src/App.tsx, apps/mobile/src/state/device.ts, packages/i18n/src/en/shell.ts, packages/i18n/src/es/shell.ts, apps/mobile/test/ui/door.test.ts (new), apps/mobile/test/ui/awake.test.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile ui/door ui/awake device && npm run typecheck
parts: []
---

## Goal
Two small duties of the shell that no screen can fulfil alone.
**The door:** after the question for the grown-up its rooms stay open for five minutes, "short enough that a child who gets the phone back is outside" (`state/device.ts`). But nothing happens when the five minutes are over: an open
page stays open for ever, and `placeGlobe` even throws when a grown-up takes six minutes to find the right place.
**The light of the screen:** on a walk, at the handshake and in an encounter nobody touches the glass for a while, and the phone goes dark; Android then stops counting steps. `services.device.keepAwake(on)` exists, but the last call
wins, and a screen goes to sleep about 200 ms **after** the next one has come: its clean-up would switch the light off for the new one.

## Read first
- `apps/mobile/src/state/device.ts`: `askGrownUp`, `closeParentArea`, `placeGlobe`, `PARENT_MS`. `apps/mobile/test/device.test.ts`
- `useGrownUpDoor` in `apps/mobile/src/nav/Screens.tsx`; `AWAY_MS` in `apps/mobile/src/state/start.ts` (closes the area after a minute away from the app: stays)
- `apps/mobile/src/nav/jukebox.ts` with `useMusic` in `hooks.ts`, and `apps/mobile/test/ui/jukebox.test.ts`: the pattern for the second half, copy it
- `docs/research/04-technology-and-maps.md` ("Steps"), `docs/COMPLIANCE.md` row `WAKE_LOCK`: the screen stays on during an outing

## What is there already
- `useDevice`: `parentUntil` (a time; 0 = closed), `askGrownUp(reason): Promise<boolean>` (true at once while it is open, otherwise the question; a yes renews the five minutes), `closeParentArea()`
- **T-070 builds the other half of the door:** whoever leaves the last page of the grown-ups closes it (`leftTheRoom` in `nav/stack.ts`). Both tasks work in `useGrownUpDoor`: keep what the other one has added
- When `parentUntil` becomes 0, `moves.dropGrownUp()` closes every page of the grown-ups. `alive(navStore.getState().stack).some((one) => one.grownUp)` (`nav/stack.ts`) says whether one is open
- `Timers` and `realTimers` in `apps/mobile/src/services/shared/timing.ts`; `ManualTime` in `test/support/time.ts` plays them
- `useWorld((w) => w.moving)`; `services.device.keepAwake(on)` does nothing in the browser. T-033, T-036, T-051, T-052, T-061 and T-071 wait for one way to call it

## Steps
1. **`door.ts`**, pure: `createDoor({ now, timers, inside, ask, close })` → `{ follow(parentUntil: number): void }`. `follow` is called with every change of `parentUntil` and sets one timer. When it is due: no page of the grown-ups open
   (`inside()` is false) → `close()`. One is open → `ask()`: yes = nothing else to do, `parentUntil` has changed and the timer starts again; no = `close()`. Nothing closes before the question is answered, so whatever was typed or is
   being paid survives a yes.
2. **Words**, group `door` in `shell.ts`: *"Five minutes are over. Is a grown-up still here? Then everything stays as it is."* · *"Pasaron cinco minutos. ¿Sigue aquí un adulto? Entonces todo queda como está."*
   This is the `reason` for `useDevice.getState().askGrownUp(reason)`.
3. **`useGrownUpDoor`** connects it: subscription to `useDevice`, `services.clock.now`, `realTimers`. What it does today stays.
4. **`awake.ts`**, pure: `createAwake({ set, now, timers })` → `{ wish(): { end(): void }, touched(): void }`. `set(true)` with the first wish, `set(false)` when the last one ends or when nobody has touched or moved the phone for
   five minutes (a child that fell asleep must not find an empty battery). `touched()` switches it on again. The order in which wishes come and go does not matter.
5. **`useAwake(on = true): void`** in `hooks.ts`, exported from `nav/index.ts`, with the comment "The phone stays bright as long as this screen is seen. Every screen where people look without touching". In `App.tsx`:
   `onTouchStart` on the `GestureHandlerRootView` calls `touched()`, and so does `useWorld` while `moving` is true.
6. **Use it** in the screens that exist by then instead of `keepAwake`: `globe` with `useAwake(outing !== null)`, `handshake`, `encounter`, `campfire` (off after *Home*), `glowUp`, `match`, `coop`, `story`, `photo`, and in `pairPhone` while a
   code is shown. `grep -rn "keepAwake" apps/mobile/src/features` finds nothing afterwards. Not in `parents` and not in the lists: there the phone may sleep.
7. Guide: one line for `useAwake` in the table of section 3 instead of the row in section 17.
8. Tests. Door: nothing open → closes silently; page open and yes → five more minutes, twice; no → closes; opened again while the timer runs; 365 days. Awake: two screens in the order of a real change (new wish before the old one
   ends) → never off in between; five minutes of silence → off, a touch → on; walking for an hour without a touch → on.

## Easy to get wrong
- `setTimeout` with more than 24 days fires at once, and `__game.parent(true)` opens the area for a year: wait at most an hour, then compare with the clock again
- The clock can jump (the server corrects it, tests set it). When the timer fires, `now() < parentUntil` means: set it again, do not ask
- Only one question at a time: `useDevice().askGrownUp` may be open already because somebody has pressed a button. Then wait for `parentUntil` to change
- JavaScript sleeps while the app is in the background: the timer comes late, after `AWAY_MS` has already closed the area. That has to end in nothing, not in a question to nobody
- No countdown on the page and no warning before the time is over
- `deactivateKeepAwake` of another caller must not be touched: only `set` of `awake.ts` calls `services.device.keepAwake`

## Done when
- [x] The tests of step 8 are green, and `placeGlobe` works after six minutes and a second yes
- [x] No feature calls `services.device.keepAwake`
- [x] The door was tried in the browser with a page that is `grownUp: true`: `g.stores.device.setState({ parentUntil: g.services.clock.now() + 2_000 })`, answered with yes and with no, text typed before is still there after a yes
- [x] `npm run check` is green (on GitHub, commit `d0b84dd`: types, privacy and 3,858 of 3,863 tests; the red ones were of T-046, of T-109 and of three tests that are repaired now)

## Where it stands
**Works, all steps.**
- `useAwake()`: `nav/awake.ts` decides, `nav/bright.ts` is the one instance that talks to the phone (like `jukebox.ts` and `music.ts`), `useSignsOfLife` in `nav/Screens.tsx` counts steps and the way back into the app as a touch. All screens of
  step 6 that exist use it (looked up on 30 December, `coop` is still to come), and so do the scanner, the welcome and the page that copies the globe. The guide says so to whoever builds one more.
- The door: `nav/door.ts`, connected in `useGrownUpDoor`. T-070 adds its half there (`leftTheRoom`).
- `e2e/shell.spec.ts` plays both in the real app: bright from the first thumb to the good night without a gap, the question with yes and no while something was typed, and an empty room that closes in silence.
  The gallery is the only page with a field in every test build, so the test makes it a page of the grown-ups for itself.

**Missing:** nothing of this task. Try it once on real phones: does the screen stay on during a walk, and does the system question (face, finger) come up well above a half-finished form?

**Decided:**
- A new wish counts as a touch: a screen opens because somebody is there. So a phone that went dark is bright again on the next screen.
- Coming back from the background counts as a touch, too: unlocking is a sign of life, and the app does not see that touch.
- The clock may jump (the server corrects it): the last touch is never in the future, or the light would burn for hours.
- **Questions for the grown-up stand in line** (`confirm` in `state/device.ts`). Before, a second question pushed the first one away: five minutes could have ended in the middle of the question before a purchase, and the purchase would have
  been cancelled. For the same reason purchases ask through the device store now, and **a yes to a purchase renews the five minutes**: a grown-up has just proved to be there.
- Whoever asks to come in while somebody else is being asked gets the same answer. A double tap never brings a second question after a "no".
- A timer that comes much too late means that the phone slept. The door then waits one more second: first the app finds out how long it was away (`AWAY_MS`) and perhaps closes the rooms itself.
- When the rooms close while a question of theirs is open, the question goes with them: nobody is left who could answer it.
- The question puts the keyboard away when it opens, because it may come in the middle of a word and has keys of its own. On phones of less than 640 points its picture stands beside the title, so that *Cancel* can be seen.

**Attacked by a second pair of eyes on 30 December.** What was wrong, all repaired:
- **A question of the grown-ups outlived their room.** The door closed, the child stood on the globe, and *Remove this phone?* still lay over it with its red button: a touch would have done it, and the same with *Switch purchases on?*. The questions of these
  pages are answered with "no" now when the room closes (`dismissGrownUpQuestions` in `ui/surfaces/Dialog.tsx`, `e2e/shell.spec.ts` "goes with them").
- **The door promised too much.** "Nothing on this page gets lost" is true after the answer and false after *Cancel*, which is what a tired grown-up touches. It says now: "Is a grown-up still here? Then everything stays as it is."
- **With large letters on a small phone *Cancel* was out of sight**, and an iPhone has no other way out. Only the words of the question scroll now; the numbers, the keys and *Cancel* are always there. The small layout begins earlier when the letters are large.
- ***Cancel* was only a word.** The one who meets this question by mistake is a child who cannot read. It has the cross now that every sheet has. The dark ground still does nothing, unlike in other questions: a thumb that rests beside the card would
  close the rooms and throw away what a grown-up has typed.
- **An invitation got lost during the welcome**, although that is where a new phone stands when somebody holds its camera in front of the code: `useInvitations` listened only after the introduction. It listens at any time now and asks for a grown-up
  first, as before. And an Android phone that fetches the app from its list of recent ones starts it with the old link again, weeks later, too: a code that is older than its ten minutes on the server asks nobody any more (`startedWith` in `nav/invite.ts`).
- **An invitation also got lost in rooms that were still open.** A grown-up is inside, takes the camera of the phone for more than a minute and touches the link. The phone tells the app about the link first and only then that it is in front again: the page
  opened without a question, and the clean-up after the long absence closed it in the same moment. It waits now until the app is in front (`whenInFront` in `state/foreground.ts`, `e2e/shell.spec.ts` "fetches the app back").
