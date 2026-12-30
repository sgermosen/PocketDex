---
id: T-028
title: Open trays that belong to one screen, and let a sheet be tall
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021]
files: [apps/mobile/src/contracts/nav.ts, apps/mobile/src/nav/stack.ts, apps/mobile/src/nav/create.ts, apps/mobile/src/nav/Layer.tsx, apps/mobile/src/ui/surfaces/room.ts, apps/mobile/src/ui/surfaces/Page.tsx, apps/mobile/src/features/gallery/pages/Sheets.tsx, apps/mobile/test/ui/nav.test.ts, apps/mobile/test/features/rules.test.ts (new), e2e/tray.spec.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile ui/nav features/rules && npm run e2e -- tray gallery && npm run typecheck
parts: []
---

## Goal
Many screens need a small sheet of their own: one pot in the garden, all friends as a list, the visitors of a ride, a Glow-Up card, a password. They have no name in `Screens`, so the first idea is a `<Sheet>` inside of the own
screen, and every time the same faults come back:
1. It lies **below** HUD and tab bar, because `App.tsx` draws these between the full screens and the sheets. The tab bar covers its lowest 78 points and stays bright above the veil.
2. The back button of Android and the two-finger Z of VoiceOver close the whole screen instead of the sheet. On the globe the back button even puts the app away.
3. A `Page` in it leaves room for HUD and tab bar, unless somebody knows `RoomProvider`.
4. TalkBack goes on reading what lies behind it (`accessibilityViewIsModal` exists only on iOS), and `useInFront()` says that nothing is open.

Screens that are sheets have none of these faults. So a tray becomes one of them. **Do this early: creature, garden and bag are waiting for it.**

## Read first
- `apps/mobile/src/nav/stack.ts`, `create.ts`, `Layer.tsx`, `Screens.tsx`: together 400 lines, all of them matter here
- The order of the layers in `Game()` in `apps/mobile/src/App.tsx`
- `apps/mobile/test/ui/nav.test.ts`: how the pile is tested without React

## What is there already
- `Entry { key, id, params, sheet, grownUp, leaving }`. Bars, music, notes and the grown-ups' door ask only `id`, `sheet` and `grownUp` of an entry. `push` refuses the same screen twice in a row: `same` compares `id` and `params`
- `Layer` gives every sheet its `Room` (`kind: 'sheet'`, no HUD, no tab bar), a net for mistakes (`Careful`), its sleep, and silence for what lies below
- `Sheet` has `tall`, but nobody can ask for it from outside. `Page scroll={false}` uses `flex: 1` inside a panel without a height of its own: nothing proves that a phone gives it any height, and the page "I tripped" in a sheet depends on it

## Decision
**`nav.tray(PotTray, { pot: 2 })` opens any component as a sheet above the front screen: a screen without a name.** Not a portal inside of `Sheet`: contexts, `Careful`, sleep and the order of "back" would have to be built a second time. The price is
small: a tray does not see the variables of its screen. It gets `params` and reads the stores, like every screen. Not a name for each of them either: about ten are planned, and `Screens` is the list of places that everybody may open.
`ways` on the globe has a name already and keeps it.

## Steps
1. **`contracts/nav.ts`**
   ```ts
   /**
    * A sheet that belongs to the front screen and needs no name of its own. nav.back() closes it. params stay as they are while it
    * is open: whatever can change comes from the stores.
    */
   tray<P>(component: React.ComponentType<{ params: P }>, params: P, options?: { tall?: boolean }): void;
   ```
   and in `ScreenDef`: `tall?: boolean`, "sheet only: always as tall as possible, for lists that load or scroll by themselves".
2. **`stack.ts`**: `Entry` gets `tray?: { component; tall }`. `same` compares the component as well: a tray without parameters would otherwise look like its own screen and never open.
3. **`create.ts`**: `tray` puts an entry on the pile with `sheet: true` and the `id` and `grownUp` of the front screen. So `nav.current`, the notes that wait during an encounter, `game.at('globe')` in tests and the closing of the
   grown-ups' rooms go on working without a change. Nothing open yet = nothing happens. It never asks for a grown-up: whoever needs one asks before.
4. **`Layer.tsx`**: `entry.tray?.component ?? def?.component`; `tall` of the tray or of the screen goes to `Sheet` and into `Room` (`tall?: boolean`); testID `tray-<id>` instead of `screen-<id>`.
5. **`Page`**: one variable `grows = !sheet || room.tall` decides everywhere between `styles.fill` and `styles.shrink`, also for `scroll={false}`. So a page without scrolling has its natural height in a normal sheet and the full height in a tall one.
6. **Gallery page `sheets`**: a third button opens a tall tray with `Page scroll={false}` and a `FlatList` of 300 rows. The two others keep showing the bare `Sheet`.
7. **`rules.test.ts`** reads the imports of every file in `src/features` and refuses what documents alone do not stop, now that many people build screens at the same time: another feature, `@game/content`, `Sheet` or `RoomProvider`, and
   `Text`, `Modal`, `Alert`, `Dimensions` of `react-native`. The gallery may do all of it. The message says what to use instead.
8. **Guide**: section 3 gets a row for `nav.tray` and one for `tall`, sections 9, 17 and 18 lose what they say about `Sheet`, T-028 and `scroll={false}`.
9. **Tests.** `nav.test.ts`: opens above its screen and has its `id`; a double tap opens one; opens without parameters, too; `back` and `systemBack` close only the tray, also on `globe`; `reset` takes it away; another full screen above it and
   back again: it is still there; a tray of a grown-up page goes together with it; a guard in the tray does not hold the screen below. `e2e/tray.spec.ts`: the tray of the gallery on `phone`, `small` and `tablet`, scrolled to its last row,
   closed by its handle and by `nav.back()`.

## Easy to get wrong
- A function in `params` belongs to the moment in which the tray was opened. A setter is fine, a value from back then is old
- A tray may wish a scene of its own, for example the garden with another `focus`: when it closes, the wish of the screen below counts again
- What other features want to open, or a test by its name, is a screen in `Screens`, not a tray
- T-023 changes `Page.tsx` as well: not at the same time, the order does not matter

## Done when
- [x] `rules.test.ts` is green, and red when a feature puts a `<Sheet>` into its own screen
- [x] A `FlatList` in `Page scroll={false}` fills a tall tray, and the page "I tripped" is complete in a normal sheet (throw once in one to see it)
- [x] The pictures of step 9 were looked at
- [x] `npm run check` is green (on GitHub, commit `d0b84dd`: types, privacy and 3,858 of 3,863 tests; the red ones were of T-046, of T-109 and of three tests that are repaired now)

## Where it stands
**Works:** `nav.tray` and `tall` (`contracts/nav.ts`, `stack.ts`, `create.ts`, `Layer.tsx`, `room.ts`, `Page.tsx`), 10 new tests in `nav.test.ts` · gallery page `sheets` with a tall tray of 300 rows and a tray that trips ·
`e2e/tray.spec.ts` (phone, small, tablet, last row, handle, `nav.back()`): 4 passed, pictures looked at · `test/features/rules.test.ts` ·
the guide (sections 3, 9, 17, 18).

**Missing:** nothing.

**Decisions**
- A tray may close with its screen when the pile gets too deep (`DEEPEST` in `nav/stack.ts`): a tray without its screen would be a tray of another one.
- `LongList` is new in the UI kit: a `FlatList` for a `Page scroll={false}` that runs out at the edges of the screen, also under the tab bar. Without it every list ended with a strip of empty paper above the tab bar.
- **The layout was measured with the layout engine of React Native itself** (its C++ source is in `node_modules/react-native/ReactCommon/yoga`), because Chromium is kinder than a phone. A list in a tall tray gets its whole height there, too.
- "I tripped" was too high for a sheet on a phone of 568 points with a status bar: the last words would have lain under the button. A scrolling `Page` is now at least as high as its screen (`flexGrow: 1` inside it takes the rest), so the
  flame, `EmptyState` and `Loading` stand in the middle when there is room, and the page scrolls when there is not. Until now `EmptyState` stuck under the title.
- `rules.test.ts` also refuses a plain `TextInput` (it does not know the keyboard, T-023) and the clock of the phone (`Date.now()`, `new Date()`): the same kind of fault, and nobody makes it today.
- The look-over of the browser tests no longer says that the dark ground of a sheet lies on the buttons of a sheet on a tablet (`e2e/support/friendly.ts`).

**Attacked by a second pair of eyes on 30 December.** Children touch everything twice, and the second touch reached what had just come: *Back* left two pages, a row of the grown-ups' room touched a rule or a field on the next page, the ground of a
sheet closed it again. Repaired for all screens at once (`e2e/shell.spec.ts`, "second touch" and "two touches"):
- **What has just come to the front takes no touch for 0.4 seconds** (`ui/surfaces/FirstMoments.tsx`): `BetweenScreens` in `nav/Screens.tsx` for pages, sheets, trays, HUD and tab bar, and the same piece in every question. It is as long as the way in of a page,
  so nobody can have read anything before. No screen has to think about it, and the guards that both accounts had built into `Sheet.tsx` are gone.
- **The time begins with the first picture**, not when the screen is made (seen by the other account, T-050): a slow phone needs longer than 0.4 seconds for that picture, and the second touch waits in front of it. So the shield counts on the thread that
  draws. And it has a colour that nobody can see: gestures on Android look for sliders and for the stage behind everything that has none.
- **Where thumbs are held a quick one counts** (`holds: true` for the handshake and the Glow-Up): a child who knows the way lays its thumb down before the picture is there. It would have lain on the shield, and nothing would have happened until it was lifted:
  in the very moment in which every walk begins. A short touch does nothing on such a place anyway, so only what answers to one touch has its shield there: "I walk alone today", "Garden", "Not now", and the thumbs with big buttons.
- **A page that is closed already takes no touch either** (`inFront` in `ui/surfaces/room.ts`): a slow phone shows it a little longer, and the second touch on its *Back* would have closed the next one. Not a rule in `nav.back()`: some screens close two at once on purpose.
- **The same question is asked once**, even when its button was touched twice before anybody could see it. The one answer belongs to the first touch.
- **Notes lie above the title of a sheet**, not on it and on its way back (`Notes` in `nav/ShellBars.tsx`).
- **The rules of a feature let types through.** `import type { Text }` was refused although a type shows nothing: the name of a festival is drawn by hand and needs it for the screen reader. A type of another feature is still refused.
- Nothing wrong was found in the pile itself. A hand that opens and closes whatever it meets, a hundred thousand times, is a lasting test now (`nav.test.ts`, "a hand that touches whatever it finds"): always a page at the bottom, no tray on the page of
  somebody else, no room of the grown-ups open behind them.
