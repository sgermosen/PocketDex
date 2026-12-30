---
id: T-267
title: Find in the browser what would end the app on a phone
phase: 1
tier: opus
size: S
area: app
status: done
needs: []
files: [apps/mobile/src/ui/theme/motion.ts, apps/mobile/src/ui/surfaces/Sheet.tsx, apps/mobile/test/support/threads.ts (new), apps/mobile/test/threads.test.ts (new), e2e/support/friendly.ts, e2e/shell.spec.ts]
verify: npx vitest run --project mobile threads
parts: []
---

## Goal
Nothing ends the app on a phone that all tests in the browser have called good.

On 30 December the parade in the real Android app (T-261) found it: **every sheet that was closed ended the app**. Settings, the bag, the shelf with things: open, close, gone. More than 450 browser tests were green, because a browser has one thread and a phone has two.

## Steps
1. Repair the sheet, and make the way in which it broke impossible: `glide()` calls `done` where the app lives, whoever gives it.
2. A test that knows both threads: the whole app goes through the plugin that prepares it for a phone, and every call on the drawing thread is followed to where the function comes from (`apps/mobile/test/support/threads.ts`).
3. What else does a browser forgive? Go through the differences, and let a machine watch those that nobody sees with their eyes.
4. The proof is the real app: the finger (T-265) opens and closes the settings.

## Done when
- [x] The test is red with the old `glide()`, and green for the whole app now
- [x] Words outside of `<Text>` are noticed in every picture of every browser test
- [x] The real Android app closes the settings and is still there

## Where it stands
**The cause:** `Sheet.tsx` gave `glide()` a function that only the app knows. The plugin marks functions that are written directly into `withSpring()`, but `glide()` is ours, so nobody marked this one, and the drawing thread called it: "Tried to synchronously call a Remote Function".

**What the test follows** (`npx vitest run --project mobile threads`, four seconds for 193 files with 373 worklets): calls of functions without the mark, also through imports and `index.ts`; names that are handed to an animation; refs that are taken along (a copy that never hears of changes);
changes of something that is only a copy; functions that are sent home although they were made on the drawing thread. Three habits of our own code are written down in `threads.ts`: gestures with `runOnJS: true` stay at home, `useFinger` promises worklets, and every `move` in `fx/recipes.ts` carries the mark.
**It found one fault in the whole app**, the sheet.

**The other differences, looked at one by one:**
- *Words outside of `<Text>`*: a browser writes them, a phone does not. `complaints()` in `e2e/support/friendly.ts` notices them in every picture
- *Things that the engine of the phone does not know* (Hermes): the types allow ES2023 and nothing newer, and Hermes has all of it. `Intl.PluralRules` is the exception, and `packages/i18n/src/plural.ts` has its own rule for that. A list of all globals that the app uses showed nothing else
- *Things of a web page* (`document`, `ResizeObserver`, `visualViewport`): only in `ui/text/shrink.ts`, `ui/text/letters.ts`, `ui/theme/letters.ts` and `stage/picture.ts`. Phones take the file with `.native.ts` that lies beside each of them

**Seen in the real Android app (30 December, 09:06 UTC, `phone-my9wfq53`, after `phone-my9qckj1` at 06:25):** bag, settings, legal and credits were opened and closed one after the other, the first two as sheets, and the app was still there at the end. The line that ended it before (*Tried to synchronously call a Remote Function*) is not in the log any more.
