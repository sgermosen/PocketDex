---
id: T-023
title: Keep the field and the next step above the keyboard
phase: 1
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-29 23:52
by: 2026-12-29-a
needs: [T-021]
files: [apps/mobile/src/ui/keyboard.ts (new), apps/mobile/src/ui/index.ts, apps/mobile/src/ui/surfaces/Page.tsx, apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/src/ui/surfaces/Dialog.tsx, apps/mobile/src/ui/controls/TextField.tsx, apps/mobile/src/debug/controls.ts, apps/mobile/test/ui/keyboard.test.ts (new), e2e/keyboard.spec.ts (new), docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile ui/keyboard && npm run e2e -- keyboard
parts: []
---

## Goal
A grown-up types on a few pages: account, joining a family, the town for the globe, a letter to support, the name of a friend. On a phone the keyboard covers the lower half of the screen, and nothing in the app moves out of its way:
the password field and the button below it cannot be seen. In the browser there is no such keyboard, so no test and no picture has noticed it. Build it once in the UI kit, then no screen has to think about it.

## Read first
- `apps/mobile/src/ui/surfaces/Page.tsx`, `Sheet.tsx`, `Dialog.tsx` and `apps/mobile/src/ui/controls/TextField.tsx`: the only four files that know something about it afterwards
- `Keyboard` in `node_modules/react-native/Libraries/Components/Keyboard/Keyboard.js`: which events there are. `checkForKeyboardEvents` in `node_modules/react-native/ReactAndroid/src/main/java/com/facebook/react/ReactRootView.java`
- `apps/mobile/src/debug/controls.ts`: how a control for tests is written

## What is there already
- `Page` has a `ScrollView` with `keyboardShouldPersistTaps="handled"` and nothing else. Its `footer` stands below the `ScrollView`. `Sheet` is an absolute panel at `bottom: 0` with `maxHeight: most`. `Dialog` is centred
- `TextField` passes `value`, `onChangeText`, `onSubmitEditing`, `returnKeyType`, `autoFocus` and some more to one `TextInput`. No `ref`: a form cannot send somebody to the next field
- iOS sends `keyboardWillShow`, `keyboardWillChangeFrame`, `keyboardWillHide` before the movement, Android only `keyboardDidShow` and `keyboardDidHide` after it. `event.endCoordinates.height`: on iOS with the safe edge at the
  bottom, on Android **without** the bars of the system (`imeInsets.bottom - barInsets.bottom`)
- The app draws behind the bars of Android (edge to edge). `adjustResize` alone does not make it smaller there any more, so waiting for the system is no solution
- `Keyboard` of `react-native-web` never reports anything. `react-native-keyboard-controller` is not installed and not needed. No new dependency
- The question for the grown-up has keys of its own (`services/grown-up/GrownUpQuestion.tsx`): it opens no keyboard

## Steps
1. **`keyboard.ts`**: one zustand store with the height, filled by the events above, listening from the first use on.
   ```ts
   /** Points at the bottom of the window that the keyboard hides right now. 0 = there is none. */
   export function useKeyboard(): number
   /** iOS counts the safe edge, Android does not. */
   export const coveredBy = (height: number, safeEdge: number, android: boolean): number
   /** How far to scroll so that the field can be seen: positive = down the page, 0 = it is visible already. */
   export function scrollNeeded(field: { top: number; height: number }, free: { top: number; bottom: number }): number
   /** For tests in the browser, where no keyboard ever opens. */
   export const pretendKeyboard = (height: number): void
   ```
   A field that is higher than the free place is shown from its top. Export only `useKeyboard` from `ui/index.ts`.
2. **`Page`** on a full screen: with a keyboard the page ends where the keyboard begins, tab bar and safe edge count no more, and the footer stands right above it. It gives the fields a function through a context:
   `reveal(view)` measures with `measureInWindow`, asks `scrollNeeded` (free = below the safe edge, above footer and keyboard, 12 points of air) and scrolls, without a movement in calm mode.
   `keyboardDismissMode="on-drag"`: the number keys of iOS have no "done", scrolling puts them away.
3. **`Sheet`** moves up by itself: `bottom` = covered points, `maxHeight` = `most` minus these points, no safe edge below. The `Page` in it does nothing for the keyboard except `reveal`. **`Dialog`**: the middle is the middle of what is free.
4. **`TextField`**: reveals the whole field with its label and its note, when it gets the focus and again when `useKeyboard()` changes while it has it (on Android the keyboard comes after the focus). New prop
   `ref?: React.Ref<ComponentRef<typeof TextInput>>`, so that `onSubmitEditing` can focus the next one; `submitBehavior="submit"` when there is a next one, so that the keyboard does not close and open again.
5. **Test control** `keyboard(points: number): void` in `controls.ts`: calls `pretendKeyboard`. One line in the table of section 16 of the guide, and one sentence in section 9 at `TextField`.
6. Tests: `coveredBy` for both systems, `scrollNeeded` (visible, below, above, too high). `e2e/keyboard.spec.ts` on the gallery page `controls`, sizes `phone` and `small`: `g.keyboard(300)`, focus the last field: field and note
   lie completely above the keyboard; the same in a sheet with a footer, in a dialog with a field as `picture`; `g.keyboard(0)` puts everything back to where it was.

## Easy to get wrong
- Padding below the `ScrollView` and an inset inside of it together count twice. Do not use `automaticallyAdjustKeyboardInsets` or `KeyboardAvoidingView` in addition
- The keyboard changes its height while it is open (suggestions, emoji): Android sends `keyboardDidShow` again. Compare the number, or the page jumps
- Android 14 and older may still shrink the window. Then `measureInWindow` and `useWindowDimensions().height` already know it: measure where the page really ends instead of adding a second gap
- When the app goes away with an open keyboard, `keyboardDidHide` can be missing: put the height back to 0 when `AppState` becomes `active` and `Keyboard.isVisible()` is false
- A page without a field must not move at all when a keyboard from somewhere else closes slowly behind it
- T-028 changes `Page.tsx` as well: not at the same time, the order does not matter
- Children never type. This task adds no field to a page for children

## Done when
- [ ] The tests above are green, and pictures of the gallery page with a pretended keyboard were looked at on the small phone
- [ ] No screen and no feature imports `Keyboard`, `KeyboardAvoidingView` or `useKeyboard` for a form
- [ ] *Where it stands* says which phones it was tried on. A real iPhone and one Android phone each before and after version 15 are needed; if you have none, write that and add the check to `tasks/T-005-test-augmented-reality-on-real-phones.md`
- [ ] `npm run check` is green

## Where it stands
Just started.
