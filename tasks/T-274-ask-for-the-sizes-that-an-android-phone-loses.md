---
id: T-274
title: Ask for the sizes that an Android phone loses
phase: 1
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 08:36
by: 2026-12-30-a
needs: []
files: [apps/mobile/src/ui/surfaces/use-size.ts (new), apps/mobile/src/ui/surfaces/Swiper.tsx, apps/mobile/src/ui/surfaces/Shelf.tsx, apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/surfaces/SoftEdges.tsx, apps/mobile/src/ui/surfaces/ScrollWindow.tsx, apps/mobile/src/ui/controls/Segmented.tsx, apps/mobile/src/ui/controls/Slider.tsx, apps/mobile/src/ui/game/ProgressRibbon.tsx, apps/mobile/src/ui/game/StoryPlayer.tsx, apps/mobile/src/ui/game/PeoplePicker.tsx, apps/mobile/src/ui/shell/Toasts.tsx, apps/mobile/src/stage/OnStage.tsx, e2e/sizes.spec.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npm run e2e -- sizes on-stage
parts: []
---

## Goal
Most screens draw something only after `onLayout` has told them how wide or high it may be. The real Android app can lose this report, and then it never comes: a shelf stays empty, a slider stands at zero and cannot be moved. A child sees an empty stall and nobody can repeat it. After this task nothing in the game depends on a report that may be
lost.

## What is known (30 December, lane "little-world")
- **Seen in the real Android app, two runs of two** (06:30 and 07:38 UTC, `npm run look -- phone -g "^screen-globe$"`): `OnStage` never heard how high its footer is, so the magic globe stood 135 pixels too low, with its foot behind Wick. The numbers of the picture fit exactly to "footer = 0". On the iPhone it was right. Since the height is asked for as well
  (`useHeight` in `stage/OnStage.tsx`), it is right on Android too (08:08)
- **Why, as far as the code of React Native 0.88 says it:** `ShadowTree::tryCommit` (`node_modules/react-native/ReactCommon/react/renderer/mounting/ShadowTree.cpp`) lays the new views out and collects whom it has to tell. If somebody else was quicker meanwhile, for example an animation of Reanimated that moves something in every frame, it answers `Failed`, the list
  is thrown away, and everything is done again. The second time the views are laid out already (`getHasNewLayout()` is false), so nobody tells them anything. It is a race: it hits what appears while something moves, and that is every screen that glides in
- **What it would do**, tried in the browser with nobody telling any size (see below): the stall, the wardrobe, the album and the photo spot are **empty**, both sliders of the settings stand at zero, the chosen tab has no tile and white letters on white, ribbons show no progress. Bag, species, the journey and quests without a ribbon stay whole
- **The first step is done** (30 December, 08:30 UTC, by the soothing games): `useSize` is in `ui/surfaces/use-size.ts` and in the kit, and `src/fx` uses it (`MistVeil`, `Particles`, `PageShine`). Without its size the shy one stood in the open, with two painted eyes on
  it. `onLayout` asks as well there, so there is only one answer
- **The ribbon and the welcome ask as well** (30 December, 08:30 UTC, T-030): `meet/glass.ts` with `Board.tsx`, `welcome/Lantern.tsx`, `welcome/TheKeeper.tsx`. Without its sizes the pane of the ribbon never came, neither in the welcome nor in any encounter: a child stood in
  front of its friend for ever. `e2e/welcome.spec.ts` plays that. With them: `Shelf.tsx` (its card was empty) and `Instead` in `OnStage.tsx` (nothing was drawn in the middle on phones without the 3D picture)
- About 60 places in 47 files wait for `onLayout`: `grep -rn onLayout apps/mobile/src --include=*.tsx`

## Steps
1. `ui/surfaces/use-size.ts`: `useSize()` gives the size and what the view needs for it (`ref` and `onLayout`). It listens, and it also asks: `ref.current.offsetWidth` and `offsetHeight` in a `useLayoutEffect` without a list, as `useHeight` does. Both count in whole points, in the browser and on phones, so the two answers never fight. `useHeight` in `OnStage.tsx` becomes one line of it.
   A view that sleeps (`Activity`) has the size 0: keep the last one, as `Swiper` and `Shelf` do today
2. `e2e/sizes.spec.ts`: open the game, then let nobody tell a size any more, then open one screen after the other and compare it with the one of a phone that tells everything. This is the whole trick, and `e2e/on-stage.spec.ts` has an example (*"the frame knows how large its parts are, also when the phone does not tell it"*):
   ```ts
   await game.page.evaluate(() => { ResizeObserver.prototype.observe = () => undefined; });
   ```
3. The toys first (`ui/`), because every screen stands on them. Then the screens; what somebody holds goes into their task as one line: *"take `useSize` instead of `onLayout`"*
4. A list has no `ref` with a size of its own (`Shelf`, `LongList`): give the size to the view around it
5. The guide says it already as the third exception in section 15 of `ADD_A_SCREEN.md`; name `useSize` there

## Easy to get wrong
- Asking happens when the component draws itself. When something inside grows later by itself (letters arrive, a card opens), only `onLayout` tells it: keep both
- `getBoundingClientRect()` counts what an animation does to the view at this moment, `offsetWidth` and `offsetHeight` do not. A screen that glides in has the right size already, but not its place: that still waits for `useArrived()`
- React Native has a switch against the cause (`enableFabricCommitBranching`). It is an experiment of its makers in 0.88: look whether it is finished when React Native is updated, and do not rely on it before

## Done when
- [ ] Every screen of the game looks the same whether the phone tells its sizes or not, and a test says so
- [ ] A slider can be moved, a shelf is full and a swiper shows its card when no size was ever told
- [ ] The real Android app was looked at once: `npm run look -- phone -g "screen-shop|screen-wardrobe|screen-album|screen-photo|screen-settings"`

## Where it stands
Just started.
