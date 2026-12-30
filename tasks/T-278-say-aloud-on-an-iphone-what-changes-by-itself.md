---
id: T-278
title: Say aloud on an iPhone what changes by itself
phase: 2
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-30 13:56
by: 2026-12-30-a
needs: [T-104]
files: [apps/mobile/src/ui/text/live.ts (new), apps/mobile/src/ui/text/Live.tsx (new), apps/mobile/src/ui/text/Words.tsx, apps/mobile/src/ui/index.ts, apps/mobile/src/ui/game/Speaker.tsx, apps/mobile/src/ui/game/StoryPlayer.tsx, apps/mobile/src/ui/controls/Stepper.tsx, apps/mobile/src/ui/controls/TextField.tsx, apps/mobile/src/ui/surfaces/Note.tsx, apps/mobile/src/ui/surfaces/Quiet.tsx, apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/game/ThumbPad.tsx, apps/mobile/src/features/friends/Parcel.tsx, apps/mobile/src/features/photo/Window.tsx, apps/mobile/test/ui/gestures.test.ts, apps/mobile/src/services/grown-up/GrownUpQuestion.tsx, apps/mobile/src/features/match/use-ease.ts, apps/mobile/test/ui/live.test.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile ui && npm run e2e -- everybody -g "ears only"
parts: []
---

## Goal
A keeper who cannot see the screen plays with the voice of the phone (VoiceOver, TalkBack). What **changes by itself** has to be said, otherwise nobody notices it: Wick says something new, the number of a stepper, a feeling that was right, a seat that is taken. About forty places say this to the phone with `accessibilityLiveRegion`.
**An iPhone does nothing with that word, and Android loses some of them.** After this task there is one way to do it, it works on both, and a test refuses every other one.

## Read first
- `docs/guides/ADD_A_SCREEN.md` 15, the line "Something important changes by itself"
- `apps/mobile/src/ui/text/Words.tsx`, `ui/game/Speaker.tsx`, `ui/game/StoryPlayer.tsx` from `const read` on, `features/match/use-ease.ts` (`tellListener`)
- `node_modules/react-native/ReactCommon/react/renderer/components/view/ViewShadowNode.cpp` (`formsStackingContext`, `formsView`)

## What is there already
- 42 places in 38 files, two thirds of them `Words`: `grep -rn accessibilityLiveRegion apps/mobile/src`
- About thirty places call `AccessibilityInfo.announceForAccessibility` by hand, in the handler of a touch. Those are right on both systems
- **Read in the sources of React Native 0.88, not heard on a phone:**
  1. iPhone: the property is read and thrown away. No file under `React/Fabric` uses it
  2. Android: a `View` that only has a layout (no colour, no `testID`, not `accessible`) is taken out of the tree, and its live region with it: `Stepper.tsx`, `safety/Rule.tsx`
  3. Android: with a background or a border, but without `accessible`, `collapsable={false}` and the like, the view stays, but its children are mounted **beside** it. The live region is empty then: `Note.tsx`, `GrownUpQuestion.tsx`
  4. A view with `key={text}` is a new one each time. TalkBack reports a change of what is there, so a new view may be silent: `Speaker.tsx`, `MeCard.tsx`
- `StoryPlayer` and `use-ease.ts` have each found a way of their own around it
- **The same half for the double tap of a reader** (found by the builder of the games, T-034, read in the sources): `accessibilityActions={[{ name: 'activate' }]}` is heard on Android only, `onAccessibilityTap` on iPhones only. `doubleTap()` in `ui/double-tap.ts` gives both. Still with half of it: `ui/game/ThumbPad.tsx`, `ui/surfaces/Sheet.tsx`
  (`onAccessibilityTap={close}`: Android hears nothing), `features/friends/Parcel.tsx`, `features/photo/Window.tsx`

## Steps
1. **`live.ts`:** `useLive(text: string | null, how: 'polite' | 'assertive' = 'polite')`. On an iPhone it says every new text except the first one, with `announceForAccessibilityWithOptions(text, { queue: how === 'polite' })`, because the next one would cut the last one off. On Android it does nothing, there the live region speaks. `tellListener` of `use-ease.ts` moves here and is what the hook uses.
2. **`Words`** calls it with `accessibilityLabel` or its own text whenever somebody gives `accessibilityLiveRegion`. That alone repairs two thirds of all places, and no feature is touched.
3. **`<Live says={text}>`** for everything that is not one text: a `View` with `collapsable={false}` and the live region, and the hook. It takes the place of the `View`s in `Stepper`, `Note`, `Quiet`, `GrownUpQuestion`, `Speaker` (outside of the animated view with the `key`). In `features/` only where nobody is at work; for the others write a line into the task.
4. **Nothing twice.** Where a handler already announces the same words (`CreatureScreen`, `FamilyScreen`, `StoryPlayer`), only one of the two stays.
5. **`live.test.ts`** reads the source: `accessibilityLiveRegion` stands only in `Words.tsx` and `Live.tsx` or on a `<Words`. A small second part with a fake `AccessibilityInfo`: the first text is not said, the second is, the same one again is not.
6. **`doubleTap()` in the four files above**, and `test/ui/gestures.test.ts` (line 47) looks for that word instead of `accessibilityActions`, so that nobody writes half of it again. With two thumbs that rest (`ThumbPad` with `toggles`), one double tap puts a thumb down and the next lifts it.
7. The guide: one line instead of the warning. The sheet for real phones (`apps/mobile/README.md`, H8) gets the four places that are worth listening to: Wick on the globe, the stepper in the shop, the feeling in a meeting, a passing note.

## Easy to get wrong
- *Read to me* and the reader of the screen are two different voices. `say()` speaks for children who see but do not read. Whoever has both on hears both: ask `isScreenReaderEnabled` before you let `say()` speak what the reader says anyway, and test it with the ear, not with the eye
- Numbers that run (`Countless`, metres while walking) must not be announced at every step. `Countless` says only where it ends
- Do not make a `Words` say its first text: the reader begins at the first heading of a new screen by itself (`nav/Layer.tsx`), and would be interrupted

## Done when
- [ ] No live region stands anywhere else than in the two files of the kit, and a test holds that
- [ ] Everything that a finger can open, close or hold answers to a double tap of both readers, and a test reads that
- [ ] The texts of "ears only" are the same as before
- [ ] ADD_A_SCREEN and the sheet for real phones say how it works

## Where it stands
Just started.
