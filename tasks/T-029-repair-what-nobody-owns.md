---
id: T-029
title: Repair six small faults that no screen owns
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 00:52
by: 2026-12-29-a
needs: [T-021]
files: [apps/mobile/src/Root.tsx, apps/mobile/src/stage/Root.tsx, apps/mobile/src/stage/use-quality.ts, apps/mobile/src/stage/scenes/Scenery.tsx, apps/mobile/src/stage/globe/Landmarks.tsx, apps/mobile/src/ui/surfaces/Dialog.tsx, tools/measure.mjs, tools/tasks.mjs, tools/test/handover.test.ts]
verify: npx vitest run --project mobile stage ui && npx vitest run --project tools && npm run typecheck
parts: []
---

## Goal
The readers of the backlog found faults between the screens. Each is small, none belongs to a screen, so everybody would walk past.

## Steps
1. **Slow phones are never recognised.** `useMeter()` in `stage/use-quality.ts` measures the pictures per second and chooses a quality, but nobody calls it. Call it where the scene is known (`stage/Root.tsx`), while a scene with a lot in it (`globe`, `garden`)
   is ready and in front. It must not measure while a scene is being built, or every phone looks slow. Browser tests set the quality by hand (`fixed: true`) and stay as they are.
2. **Scenery and wells stand still.** The models from `props/` have a clip `idle` (wind mills, lanterns, water), but `Scenery.tsx` and the well in `Landmarks.tsx` never name one. Look in one built `.glb` which clips are there, play them, and only for what is near
   on the globe, with `useCalm()` off, and not on quality `low`.
3. **A dialog says nothing.** With *Read to me* on, `Speaker` and `StoryPlayer` speak, but `Dialog` does not (release checklist 9.6). Say title and text when it opens, `hush()` when it closes. Not for `grownUp` questions.
4. **`startStores()` in `Root.tsx` has no catch.** If the storage of the phone fails, the app shows the splash for ever and nobody knows why. Show the page "I tripped" with *Try again*.
5. **`tools/measure.mjs`** does not count the wells of the globes (`well-<realm>`), so a missing one is not in `npm run status`.
6. **`npm run tasks -- check`** warns, without failing, when two tasks that are `taken` by different pages name the same file.

## Done when
- [ ] Each of the six has a test or, for 2, a picture before and after
- [ ] `npm run check` is green

## Where it stands
