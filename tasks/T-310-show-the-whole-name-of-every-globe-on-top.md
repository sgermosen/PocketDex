---
id: T-310
title: Show the whole name of every globe on top of the album
phase: 2
tier: haiku
size: S
area: app
status: taken
since: 2026-12-30 14:00
by: 2026-12-30-a
needs: []
files: [apps/mobile/src/features/album/Leaf.tsx, e2e/spanish.spec.ts, e2e/wardrobe.spec.ts]
verify: npm run e2e -- spanish
---

## Goal
A family with a phone that is 320 points wide reads "Reino de las Buenas ..." and "Biblioteca Duermev..." as the title of two of the eight chapters of its album.

## Steps
1. `apps/mobile/src/features/album/Leaf.tsx`: the name of the globe is `<Words kind="heading" lines={1}>` and stops shrinking at 0.78 of its size. The place beside "40 of 40" is about 160 points wide, the two names need 192 and 167 at that size. Let it shrink further on a small phone (`minimumFontScale`, as `RibbonTitle.tsx` does),
   or give it a second line: look at both and take the one that a child can read. The names of today are in `packages/content/src/es/<globe>.ts`, so measure with those, not with these two.
2. The same line with the largest letters of the phone, and in the leaf of a festival.
3. `testID="leaf-name"`, and `e2e/spanish.spec.ts`, *no name in the album is cut, on the smallest phone*, looks at it too. It has to be red before step 1.
4. On the way: `e2e/wardrobe.spec.ts`, *a small finger that drums, and one that is gone at once*, taps a plate before the shelf is drawn and was red by chance once. One line after `await wardrobe(game);`: wait until `thing-hat-frog` is visible.

## Done when
- [ ] No title of a chapter is cut on 320 points, in both languages, and a test holds it
- [ ] You have looked at the eight titles

## Where it stands
Just started.
