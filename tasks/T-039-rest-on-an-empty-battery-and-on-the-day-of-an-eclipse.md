---
id: T-039
title: Rest on an empty battery and on the day of an eclipse
phase: 2
tier: sonnet
size: M
area: app
status: done
needs: [T-031, T-032]
files: [packages/core/src/eclipses.ts (new), packages/core/src/index.ts, packages/core/src/commands.ts, packages/core/src/balance.ts, packages/core/src/rules/guards.ts, packages/core/src/rules/outings.ts, packages/core/test/outings.test.ts, apps/mobile/src/contracts/services.ts, apps/mobile/src/services/phone/device.ts, apps/mobile/src/services/phone/battery.ts (new), apps/mobile/src/services/shared/battery.ts (new), apps/mobile/test/battery.test.ts (new), apps/mobile/src/stage/ar/entrance.ts, apps/mobile/src/stage/ar/room.ts, apps/mobile/src/stage/ar/useRealRoom.ts, apps/mobile/src/services/create.ts, apps/mobile/src/services/harness/battery.ts (new), apps/mobile/src/debug/controls.ts, apps/mobile/src/features/globe/*, apps/mobile/src/features/outing/Handshake.tsx, packages/i18n/src/en/common.ts, packages/i18n/src/es/common.ts, packages/i18n/src/en/home.ts, packages/i18n/src/es/home.ts, e2e/rest.spec.ts (new), docs/legal/SAFETY_CONCEPT.md, docs/COMPLIANCE.md, apps/mobile/src/state/battery.ts (new), apps/mobile/src/state/reminder.ts, apps/mobile/src/fx/reactions.ts, apps/mobile/src/services/harness/simulation.ts, apps/mobile/src/ui/icons/household.ts, docs/legal/RELEASE_CHECKLIST.md]
verify: npx vitest run --project core outings && npx vitest run --project mobile features/globe && npm run e2e -- rest
parts: []
---

## Goal
Two sentences of the safety concept are not in the game yet, and both protect somebody. A phone with an empty battery cannot call for help on the way home. And on the day of an eclipse nobody shall hold a phone up and look past it: that can destroy an
eye, and it does not hurt when it happens. The page for families already promises the second one. Deadline for it: **1 July 2027**.

## Read first
- `docs/legal/SAFETY_CONCEPT.md` section 4 (eclipses), 5 (numbers), 6 (sentences 7 and 9, word by word)
- `packages/core/src/rules/outings.ts` (all of it), `quietNow` and `minutesUsedUp` in `rules/guards.ts`
- `troubleOf` in `apps/mobile/src/features/globe/now.ts`, `Trouble.tsx`, `OutingRibbon.tsx` and `Edges.tsx` in the same folder

## What is there already
- `outing.start` refuses with `busy`, `quietHours`, `sleepy`, `parentOnly`. `tick` (every 30 s) ends the daylight: it emits `{ type: 'sleepy', reason: 'minutes' | 'quiet' }` and sets `outing.sunset`. A meeting that is running can always be finished
- The globe asks `wouldRefuse({ type: 'outing.start', together: true })` while it sleeps and shows `common.error.<code>`, the handshake does the same. So a new refusal of the rules is seen in both places without a new screen
- `TroubleNote({ trouble })` = one line of paper under the ribbon with a picture and `home.trouble.<trouble>`. `troubleOf` returns the most important one
- `expo-battery` is in `apps/mobile/package.json` and nobody uses it: `getPowerStateAsync()` → `{ batteryLevel (0-1, -1 = unknown), batteryState }`, `addBatteryLevelListener`, `addBatteryStateListener`, `BatteryState.CHARGING`, `.FULL`. It asks for no permission and sends nothing
- Icons `sign-battery`, `sun`, `glasses`. `pretendCodes` in `apps/mobile/src/services/harness/codes.ts` (`createListeners`) is the example for something that a test makes happen on the pretend phone

## Steps
1. **`eclipses.ts`**, data and one function:
   ```ts
   /** Hours in which the shadow of the moon touches the Earth, in UTC. Source: docs/legal/SAFETY_CONCEPT.md, section 4. */
   export const ECLIPSES: ReadonlyArray<{ from: number; to: number }>;
   export const sunIsCovered = (now: number): boolean;
   ```
   2 August 2027 from 7:30 to 12:45 is in the document. For 6 February 2027 and 26 January 2028 look up the first and the last contact of the half shadow with the Earth at the source that the document names, round outwards to a quarter of an hour,
   and write both into the table of the document with a link. Two sources have to agree.
2. **The rule.** `sunCovered(g)` in `guards.ts` (never in the sandbox of tests, like `quietNow`). `outingStart` and `outingExtend` refuse with the new `GameErrorCode` `eclipse`, **before** every other reason except `busy`. `tick`: reason `'eclipse'`, before `minutes` and `quiet`. It holds for all ways to walk, also for
   the sofa, and everywhere on Earth.
3. **Its words**, `common.error.eclipse`, sentence 9: *"Today the moon covers the sun. Put me away, and look up only with eclipse glasses."* · *"Hoy la Luna tapa el Sol. Guárdame, y mira arriba solo con gafas de eclipse."* When it catches a family in the middle of a walk, `Sunset` in
   `Edges.tsx` says this one instead of *"Time to walk home"*, with the picture `glasses`, and offers no more minutes.
4. **No camera either.** `entrance.ts` of the view into the real room (T-097) asks `sunIsCovered(services.clock.now())` first of all. When it is not there yet, write this line into *Where it stands* of T-097. The scanner for QR codes stays: it is used at the kitchen table.
5. **The battery as a service.** `DeviceService.onBattery(listener: (state: { level: number; charging: boolean } | null) => void): Unsubscribe`: tells the state at once and after each change; null = the phone does not say it. On the phone with `expo-battery`, in the harness with a small emitter, and
   `g.battery(level, charging?)` in `controls.ts`.
6. **On the walk.** `BALANCE.limits.batterySleepy` = 0.15. Hook `useSleepyBattery(): boolean` in the folder of the globe: below that number and not charging; once true, it stays so until 0.2 or until somebody charges.
   - new `Trouble` `battery` with sentence 7: *"The battery is getting sleepy. Let us keep the rest for calling."* · *"La batería tiene sueño. Guardamos lo que queda para llamar."* It comes right after `tooFast` and is shown for 12 seconds, once per walk; then only `sign-battery` stays beside the metres, with the same words for the ear
   - from now on the screen may go dark: the wish to stay awake ends (`useSensors`, or `useAwake` after T-025). The steps count in the pocket
   - in the handshake the sentence takes the place of the question about the weather, as a `GrownUpLine`. The door stays open: it is a hint and not a ban
7. **Documents.** Safety concept: section 4 *what we do* (simple pause, everywhere, built), section 5 (`limits.batterySleepy`), and where sentences 7 and 9 are said. `COMPLIANCE.md`: G12 is done in its simple form.

## Easy to get wrong
- **The simple pause on purpose.** The exact one, for this place and to the minute, would need to know where a family is that only counts steps, and an error of ours could cost a child its eyes. Decided here; `docs/ROADMAP.md` may still bring the exact one later, on top of this
- UTC, not local time. The browser tests run in Madrid: 9:30 there is 7:30 UTC in August
- The server plays every command again with the same rules. An old app without this rule must not be locked out: `outing.start` in these hours is refused, everything else goes on
- Nothing is lost: metres, friends and the campfire of a walk that was cut short count as always
- No fear in the words, no number of percent, no red battery, no second reminder. A battery that is almost empty is no fault of the child
- `level` is -1 on many computers and simulators: that is `null`, not "empty"

## Done when
- [x] Unit tests: one minute before, inside and one minute after each eclipse; a walk that is running when it begins; the sandbox; quiet hours at the same time
- [x] e2e `rest`: `game.open({ at: '2027-08-02T10:00' })`: the globe says the sentence, no button starts a walk, everything else stays open. A walk with `g.battery(0.1)`: the sentence once, then the sign; plugged in: gone. The handshake with 10 percent
- [x] Pictures of all four states in both languages, at `small` too, looked at
- [x] The table of the safety concept names its sources, and `npm run legal` was run if a text for families has changed
- [x] `npm run check` is green

## Where it stands
**Built, played by a second pair of eyes and repaired.** All nine browser tests `rest` are green on GitHub with the last version of the code, and so are `outing` and `reminder` there and `globe` on the machine here.

**`npm run check`:** run 52719234825 on GitHub (commit `7c6933a`, with the last code of this task): types, lint, recipes, content and backlog are green, and 6198 tests. One was red and is not of this task: `apps/server/test/console/support-storm.test.ts` (T-079, being built), changed in `fec49bb` two minutes later.

**Looked at by 2026-12-30-a:** what was wrong, and is repaired
- **The largest letters on the smallest phone:** while the battery (or the evening) was being said, "Say hello" lay behind the shelf, and of the sentence about the sun only two lines could be read, not the one about the glasses. Now the globe says one thing there: `tight` in `GlobeScreen.tsx` and `Edges.tsx`. The test with the largest letters measures both
- **The door asked the rules only once.** Whoever stood there when the moon reached the sun (or at eight in the evening) held two thumbs for three heartbeats and heard "no" then, and whoever was too early had to go out and come back. Now the answer changes by itself, and a thumb whose place has gone counts as lifted
- **A reminder could ring a few minutes before an eclipse.** It is left out when a whole walk from then on would run into one
- Fine as it was: drumming on the big button, the voice (says the sentence about the sun once), left hand, sentence and sign of the battery for a screen reader, the sandbox, a loose cable.

What is there
- Rules: ten eclipses from 2027 to 2030 in `packages/core/src/eclipses.ts`. `outing.start`, `outing.extend` and `tick` know them, before quiet hours and a full day. The server needs no list of codes: it takes the type, and `ui/text/problem.ts` says "Something wobbled" for a code that an app does not know
- The camera: `stage/ar/entrance.ts` asks first of all and once more at the end, `useRealRoom` closes an open one within five seconds. Both say the sentence
- The battery: `services.device.onBattery`, `g.battery(0.1)`, `g.battery(0.1, true)` = plugged in, `g.battery(-1)` = the phone does not say it. `useSleepyBattery` lives in `state/battery.ts`, because the globe and the door both need it; `useBatteryNote` in the folder of the globe
- A picture of its own, `eclipse-glasses`: paper and black foil. The pink `glasses` of the wardrobe would tell a child that ordinary glasses are enough
- The reminder of grown-ups (`state/reminder.ts`) leaves out an hour in which the globe would send everybody home again
- **What the first pictures showed, repaired:** on the smallest phone a long sentence pushed the big button behind the shelf, so the round buttons make room there (also on every ordinary evening). A note said "Good night, little globe" at half past nine in the morning: during an eclipse it says the sentence, and on the globe it is silent, because Wick speaks
- **Tests of an eclipse need a place in the world:** the pretend phone lives where it is the afternoon now, so `'2027-08-02T10:00'` alone was another moment on every machine. `at: '2027-08-02T10:00+02:00'` is Madrid

**Open, for somebody else**
- **Sources:** the pages could not be opened from here (eclipsewise.com and eclipse.gsfc.nasa.gov are closed to this machine), only read through a search engine; a calculation of our own found the same ten days, less than a minute apart. Whoever has a free network opens the links of the table in `docs/legal/SAFETY_CONCEPT.md` once
- **The door with the largest letters on the smallest phone** shows only the first two lines of the word for the grown-up, whatever it is (battery, weather, evening); a finger pulls the rest. In Spanish, for somebody who may also walk alone, only one line of Wick is left beside it
- **On a real phone (T-005):** `expo-battery` was tried with a pretended one only
- After 2030 the list is empty: `docs/legal/RELEASE_CHECKLIST.md` 9.9 asks once a year
