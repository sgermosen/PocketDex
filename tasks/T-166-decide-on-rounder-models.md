---
id: T-166
title: Decide with pictures and numbers whether the Brumigos get rounder models, and build them
phase: 3
tier: sonnet
size: M
area: art
status: open
needs: [T-090, T-091, T-092, T-093, T-094, T-165, T-233]
files: [packages/creature-factory/src/assemble.ts, packages/creature-factory/src/check/check.ts, packages/creature-factory/src/node/build.ts, packages/creature-factory/test/assemble.test.ts, packages/creature-factory/test/check.test.ts, packages/creature-factory/test/export.test.ts, packages/creature-factory/README.md, packages/content/looks/README.md, docs/ARCHITECTURE.md]
verify: npx vitest run --project creature-factory && npm run content:check
parts: []
---

## Goal
Seen from close by, in an encounter and in the real room, round Brumigos show corners at their outline. More triangles make them visibly smoother, and make every file about half as large again. This is a choice between beauty and download, so somebody has to look at both side by side **once**, when nobody draws any more, because every model is built again.

## Read first
- `packages/creature-factory/README.md`, the table with the limits
- `packages/creature-factory/src/assemble.ts` (`TRIANGLES`, `TRIANGLES_OF_A_FACE`), `src/check/check.ts` (`MOST_TRIANGLES`, `MANY_TRIANGLES`, `RICH`)
- Steps 1 and 3 of [T-105](T-105-run-smoothly-on-a-cheap-phone.md)

## What is there already
- `TRIANGLES = { creatures: 7000, props: 3600, avatar: 2200 }`. Tried on 24 December: creatures with 12,000 and props with 5,000 are visibly smoother; a creature then has 465 to 519 KB instead of 317 to 369 KB
- Measured on 30 December: 355 creatures, 372 KB on average, the largest 495 KB; 81 props, 160 KB on average. Packs: `core` 22.7 MB, a globe 16.6 to 18.5 MB, a festival 0.9 to 1.8 MB
- **The limit is in the way:** T-105 allows 20 MB for the pack of a globe and 120 MB for the app. Half as much again is 22 to 25 MB for a globe
- `MOST_TRIANGLES = 12_000` and `MANY_TRIANGLES = { creatures: 10_000, props: 4_500, avatar: 3_500 }` in `check.ts`; `MOST_BYTES = 500_000` in `src/node/build.ts`; the tests name 12,000 and 500,000 too

## Steps
1. **Twelve models in both versions**: three round ones, three of cloth or wool, three with thin parts, three props. `npm run preview -w @game/creature-factory -- <ids> --near`, once with 7,000 and once with 12,000. Also try 9,000: the first thousands bring the most.
2. **Where do the triangles go?** Before all get more: do the round outlines get enough, and flat backs too many? A better share costs nothing.
3. **Can the files be smaller?** Measure one globe pack: compressed on the way (`Content-Encoding: gzip`, does the app check the hash after unpacking?), colour pictures with a lower quality, shorter numbers in the animations. The packs are signed file by file; read `docs/ARCHITECTURE.md` 6 first.
4. **Decide**, with a table in the journal: triangles, KB per model, MB per globe, MB of the app, pictures looked at. The rule: a globe stays below 20 MB for the way over the network. If that does not work, take fewer triangles, not a higher limit.
5. **Change it**: the three constants in `assemble.ts`, the limits in `check.ts` and `build.ts` a fifth above, the three tests, the numbers in both README files. **The README of the factory says 9,000 as the goal and the code 7,000**: one of them is wrong today.
6. Tell whoever works on T-029 or T-105 (a line in their *Where it stands* when the task is free, otherwise the journal): eight models on a globe at the same time are 40,000 triangles more.

## Easy to get wrong
- The key of a model contains the program: after the change all 450 are built again. That is an hour on four processors. Not while somebody else is drawing
- `RICH = 1.4` lets a recipe ask for more than the usual number. 12,000 times 1.4 is above every limit
- The weak phone decides, not the computer on which you look

## Done when
- [ ] The pictures of the twelve models were looked at side by side, the table and the decision stand in the journal
- [ ] Code, limits, tests and both README files name the same numbers
- [ ] After `npm run assets` every globe pack is below 20 MB, and `content:check` has no new warning
