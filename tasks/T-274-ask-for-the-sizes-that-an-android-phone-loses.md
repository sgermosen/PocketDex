---
id: T-274
title: Ask for the sizes that an Android phone loses
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: []
files: [apps/mobile/src/ui/surfaces/use-size.ts (new), apps/mobile/src/ui/surfaces/Swiper.tsx, apps/mobile/src/ui/surfaces/Shelf.tsx, apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/surfaces/SoftEdges.tsx, apps/mobile/src/ui/surfaces/ScrollWindow.tsx, apps/mobile/src/ui/controls/Segmented.tsx, apps/mobile/src/ui/controls/Slider.tsx, apps/mobile/src/ui/game/ProgressRibbon.tsx, apps/mobile/src/ui/game/StoryPlayer.tsx, apps/mobile/src/ui/game/PeoplePicker.tsx, apps/mobile/src/ui/shell/Toasts.tsx, apps/mobile/src/stage/OnStage.tsx, apps/mobile/src/ui/surfaces/Scroller.tsx (new), apps/mobile/src/ui/keyboard.ts, apps/mobile/test/ui/sizes.test.ts (new), e2e/sizes.spec.ts (new), e2e/support/sizes.ts (new), docs/guides/ADD_A_SCREEN.md, apps/mobile/src/nav/Layer.tsx, apps/mobile/src/ui/surfaces/use-same-place.ts, apps/mobile/src/ui/surfaces/same-place.ts, apps/mobile/test/ui/same-place.test.ts, e2e/keyboard.spec.ts]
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
- [x] Every screen of the game looks the same whether the phone tells its sizes or not, and a test says so
- [x] A slider can be moved, a shelf is full and a swiper shows its card when no size was ever told
- [x] The real Android app was looked at once: `npm run look -- phone -g "screen-shop|screen-wardrobe|screen-album|screen-photo|screen-settings"` (sixteen screens, 12:05 UTC, see the end)

## Where it stands
**30 December, 11:30 UTC.** Built. All 18 tests of `sizes` and `on-stage` are green since the last change of the code, in two runs here: 16 until 10:58, when the time of that run was over, and the other two at 11:25 UTC.
Neighbours, on GitHub since 10:25 UTC: `album saga` (32), `photo settings` (30), `wardrobe shop trades` (36), `phone-layout gallery` (8) and `outing` are green. `match` had three red tests: 186 and 453 are known and were repaired by T-268 after that run had begun; 318 (*with the 3D picture*) waited 40 seconds for a note to leave. All three were green here at 11:33 UTC with the files of that hour; why the note stayed on GitHub is not known.
The photos of the real Android app (12:05 UTC) and the second pair of eyes (13:55 UTC) stand at the end. **It was said to look first** at the first pictures after opening (`whoever opens a screen ...`) and at the `Toasts`, because their shape depends on their own height.

What there is:
- `ui/surfaces/use-size.ts`: `useSize` (width and height), `useAskForSizes` and `sizeOf` for what needs more. It asks before every picture that its component draws. Whoever finds a new size makes all others ask once more, together, before the picture is shown. After a turn or a fold everybody asks again
- `ui/surfaces/Scroller.tsx`: a ScrollView that asks how high its window and its content are and tells it in the usual way. It is in `LongList`, `Shelf`, `ScrollWindow`, `ReadOn`, `Swiper`, `OnStage` and everywhere `useEdges` was used
- Bead, ribbon and tile are made when their width is known, so nothing jumps from 0
- `apps/mobile/test/ui/sizes.test.ts` reads the source: whoever listens without asking makes it red. `e2e/sizes.spec.ts` lays every screen beside the one of a phone that never tells a size, twice: the usual phone, and large letters on a small one

### The three heaps (all 45 files that had `onLayout`)
**(a) Empty, wrong or not to be touched without the report. All have `useSize` now:** `Segmented`, `Slider`, `ProgressRibbon`, `StoryPlayer`, `OnStage`, `PosterOnWall`, `PosterPaper`, `Unrolled`, `saga/Picture`, `SagaScreen`, `TwoHands`, `EmptyTable`, `PotTray`, `GardenScreen`, `Leaf`, `Handshake`, `StoryScreen`,
`OtherPhone`, `Way`, `Bars`, `photo/Window`, `photo/Print`, `coop/End`, `coop/Play`, `CheerOff`, `PlayTable`, `MapView`, `Stage` (it kept 390 x 844 for every phone), `gallery/Posters`; and the light of the camera in `Print`, which stayed white for ever: it has a timer now
**(b) Only a nicety, or a good first guess. They have it as well, because it costs one line:** `PeoplePicker` (guesses the width of the page), `Sheet` (how far it glides out), `Toasts` (the shape of a note), `quests/ButtonCard` (the thread), `SettingsScreen` (keeps its place in another language)
**(c) More than width and height:**

| Where | What it needs | How it survives |
|---|---|---|
| `ScrollWindow`, `ReadOn`, `SoftEdges`, `use-same-place`, `Swiper`, `GlobeShelf`, `saga/Path`, own lists of six screens | the window of a list, and the height of what lies in it | `<Scroller>` asks for both and calls the same functions |
| `LongList`, `Shelf` (`FlatList`) | without the height of its window a list never makes more than its first ten rows | the same, through `renderScrollComponent`. The height of single rows may be lost: the list guesses from the others, and without any it makes more rows than it needs |
| `meet/Middle`, `games/Play` | a position on the screen | measured when the screen has arrived, and again when `useSize` has another size |
| `bag/Pockets` | that a thing lies in its place, to scroll there | asks once in an effect: everything lies there by then |
| `ui/keyboard`, `App` | the lower edge of the app | `useFloor` on an empty view as large as the app |

### What it costs
In the browser, 300 friends in the garden: opening the list asked 90 to 242 times (6 to 8 ms in all), 120 pictures of scrolling over 7,200 points asked 477 to 563 times (6 to 12 ms, at most a tenth of a millisecond in each picture). A test keeps that. On a phone it has not been measured.

### Two repairs beside the way
- **Cards jumped back to the first one** when another page opened while they still moved (found by the second pair of eyes for T-073): `Swiper` believes no place from a page that has no width. The test in `sizes.spec.ts` is red without it
- **Words in a ribbon** had a box exactly as high as their line, and with large letters a phone makes a dot of that (T-099): the box in `ProgressRibbon` is 24 points higher now. Nobody sees a difference in the browser; the real Android app has to show it

### Other tests on a phone that tells no size (30 December, 09:12 to 10:12 UTC, on GitHub)
161 tests of 12 files were played once with `loseSizes` before every one, 159 of them green: `encounter`, `friends`, `games`, `keyboard`, `quests`, `story`, `shell`, `bag`, `coop` and `festival` as they were at 09:12; of `wardrobe` only the first two and of `garden` the first three, then the hour of the machine was over. `photo`, `match`, `outing` and `trades` were never reached that way. Two were red:
- `shell.spec.ts:414` (*after five minutes the rooms ...*) complains about a *3* of 4 points in the picture `sigue-aqui`. It does so on a usual phone as well, so it is not about sizes
- `coop.spec.ts:337` (*four chairs with long names*) stood still for 15 minutes on GitHub. Here the same test on the same silent phone was green in 47 seconds. The reason is not known

### How the two phones are compared
`e2e/sizes.spec.ts` compares every visible thing to 2 points. Two phones only become alike with the same dice (`sameDice`) and the same minute for every screen (the campfire chooses by the minute what a walk is as long as). Two exceptions: the portrait in a meeting breathes and may differ by 16 points; of the glove that shows a gesture (`testID="glove"`) only the point where it begins and its sentence are compared, because hand and ring move and fade for ever.
What the comparison cannot see: something that is wrong on both phones, a state of a screen that `WAYS` does not open, and colours.

### Photos of the real Android app (ordered by the lead)
- `npm run look -- phone -g "screen-shop|screen-wardrobe|screen-album|screen-photo|screen-settings"`: full shelves, both beads in their place with colour to their left, the tile below the chosen tab, stickers on the page
- `npm run look -- phone -g "screen-quests|screen-saga|screen-report|screen-story|screen-handshake|screen-match|screen-campfire|screen-legal"`: ribbons, the postcard way opened at its stop, the bars, the bubble below the guardian, the plates, the card that lies in the middle
- `npm run look -- phone -g "screen-globe|screen-garden|screen-place-globe"`: the globe above Wick, the buttons right below the pots, the arrows at the edges of the map

**Seen from outside** (2026-12-29-a, T-099, 09:22 UTC), one word for `ui/game/ProgressRibbon.tsx:57`, which you hold: with the largest letters the words **in** a ribbon (`text`, in the offer of the shop and in the trays of a creature) have a line of 20 × 1.5 = 30 points in a box of exactly 30. On phones with 2.625 or 2.8125 pixels for a point, the emulator is one of them, the line is
rounded up, no longer fits and becomes a dot (T-104, last remarks). `squeezedBy` in `ui/text/shrink.ts` cannot see this one, because the box floats and has no `height` of its own. `maxFontSizeMultiplier={1.4}` on that `<Words>` is enough.

**Seen by the lead (30 December, 10:52 UTC): the photos of the real Android app with your work are good.** Eleven screens with the usual letters (`phone-my9z…`, app of 10:16, JavaScript of 10:28): full shelves, both beads in their place with colour to their left, the tile below the chosen tab, the postcard way, the ribbons, the bars. Nine with the largest
letters: readable and whole, except for the number of the level beside the face. That was no fault of yours: on Android `maxFontSizeMultiplier` limits the letters and not the height of their line, so `Words` enlarges its letters itself there since 10:55 UTC (`ui/text/letters.android.ts`, the reason stands in the journal under *Decided*). For the words in
your ribbon that means: 1.4 is enough now on Android as well. Eight more photos with the largest letters (11:13 UTC, `phone-mya0q2v8`) show the level as a number and every shelf full.

**Seen by the lead (30 December, 12:06 UTC): sixteen screens of the real Android app with the finished work, none of them empty** (`phone-mya2isaz`, JavaScript of 11:45): stall, wardrobe, album, photo spot, settings, quests (also with a present), journey, report, story, handshake, Cheer-Off, campfire, legal, garden and the page that places the globe. Shelves are full to their edges, both
beads stand in their place with colour to their left, the chosen tab has its tile, the postcard way stands at its stop, the friends of the Cheer-Off lie in their row, the arrows and the two big buttons stand below the globe. The box that waited for these photos is ticked; what the second pair of eyes still finds is yours.

**Seen by the lead (30 December, 12:50 UTC), for whoever takes the second look: two of your comparisons are red in the complete run on GitHub** (run 52745828544, code of 12:05). Neither is about sizes:
- *2 of 4*, the meeting: the portrait has the name *Who could this be?* since T-279, so the exception for what breathes (`MOVES` in `sizes.spec.ts`: `/· (Flaplet|\?)$/`) no longer finds it. Add that name
- *3 of 4*, the campfire: the first phone said *13 blue whales*, the second *3 football pitches*. The minute is set before the page is opened, but the way to the campfire is a walk, and on a slow machine a minute can be over before it ends. Set the time once more where the walk ends (`WAYS`), or let the clock of both phones stand still
- *shell.spec.ts:414* in the same part is the old helper for large letters, repaired since 12:31 UTC

**Seen from outside** (2026-12-29-a, 12:55 UTC, from the look at T-061), for `ScrollWindow.tsx` and `use-same-place.ts`: on a phone that was folded or unfolded, **the keyboard hides the field** as long as nobody has scrolled since. The page brings the field into view (`keep` in `ui/keyboard.ts`), and 0.3 s later `useSamePlace` pulls it back to its old place: the keyboard is
another height of the window, and that counts as "part of the folding". Measured with *First your password* (any page with a field does it): opened on 390 x 844, folded to 320 x 568, the field touched 0.4 s later, a keyboard of 260: the field ends at 395 and the button above the keyboard begins at 220. Never folded: 186. The test *does not pull anybody away when ... the keyboard comes*
only asks a phone that was never folded. Whoever types has a hand on this page: when a field reports itself (`typing.here`), the memory of the fold can go, as after a finger.

**Seen from outside** (2026-12-29-a, T-053, 12:58 UTC), for `SoftEdges.tsx`: in the real Android app one row of pixels stays free below the lower edge. On the poster of a festival, where the sky fades over bright paper, it was a line from side to side right above the button. Yoga rounds where a box begins relative to its parent and its
height from its absolute edges, so what has `bottom: 0` ends one row before its parent on one phone in eight, and one row after it on another one (calculated with `yoga-layout` for seven densities, iPhones too). On a page it only leaves a thin slice of a letter or a card. The poster has a frame with `bottom: -1` around both edges now
(`edges` in `PosterOnWall.tsx`). When `SoftEdges` goes one point further itself, every page has it, and that frame can go.

### Looked at by 2026-12-30-a (second pair of eyes, 30 December, 13:10 UTC)
**Attacked:** all 38 screens on a phone that loses every second report (390 x 844 in Spanish, tablet in English) and on one that tells only its first size, late (320 x 568 in Spanish, a phone folded with letters of 1.5); every control of every screen pressed, scrolled to the end and unfolded with the sheet open, on a phone that tells and on one that
does not; notes over sheets on a silent phone; who still asks when nothing happens (nobody, except two questions in three seconds in `coop` and `gifts`: no loop). All 38 screens laid beside the app of 08:36, before this work: what differs came with other tasks or is something that breathes.

**Found and repaired, each with a test:**
1. **A page did not notice that a card inside of it had opened.** The receipts of the family store ended in a hard cut above the button, because only the card drew itself. After every touch everybody asks once more now (`askAgainSoon` in `use-size.ts`, called by `nav/Layer.tsx`). `sizes.spec.ts`, *a card deep inside ...*, is red without it
2. **After folding, the keyboard hid the field** (the remark of 12:55 UTC above). The memory of the fold is over as soon as somebody types on the page. `keyboard.spec.ts`, *a phone that was folded a moment ago ...*, is red without it: the field ended at 488, the button began at 220
3. **An unfolded phone would have stood between two cards**: `Swiper` goes back to its card when its width changes. Read in the code of the native list; a browser does this by itself, so the test *a phone that is opened or closed in front of a card* cannot be red there
4. `sizes.test.ts` excused a plain `onLayout` when the same file used `useSize` somewhere else. Not any more

**The two red comparisons of 12:50 UTC:** the name of the portrait is known now. The campfire was not about the walk: the game never lets its clock run backwards, so on a machine that needs more than a minute for a screen, setting the next minute did nothing. The steps are six minutes wide now.

**Tried, and no mistake:** an old size that arrives late takes nothing back (new test, ten screens): it changes something, so all is asked again.

**Green since the last change of the code:** all 16 of `sizes` on GitHub (13:53 UTC), all 5 of `on-stage` and all 8 of `keyboard` here, *folded at the end of the list* in `settings`. An hour before, `on-stage` was red for some minutes because of the half-built flat globe (T-037).

**Beside the way:** the album loses a quick finger now and then. That is older than this task: T-301.

**Not known:** what asking costs on a real phone; why `coop.spec.ts:337` once stood still on GitHub. **Seen in the code only:** `PageShine` shines once more when its width changes, for example when a phone is unfolded.
