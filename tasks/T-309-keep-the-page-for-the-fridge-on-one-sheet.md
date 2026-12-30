---
id: T-309
title: Keep the page for the fridge on one sheet, and promise only what the maps can do
phase: 1
tier: sonnet
size: S
area: docs
status: taken
since: 2026-12-30 14:00
by: 2026-12-30-a
needs: []
files: [infra/pages.css, e2e/first-walk-paper.spec.ts (new), docs/legal/SAFETY_CONCEPT.md, docs/legal/RELEASE_CHECKLIST.md, tools/test/promises.test.ts, tasks/T-213-make-the-maps-of-ireland-and-spain.md]
verify: npx vitest run --project tools promises documents && npm run e2e -- first-walk-paper
---

## Goal
*Before the first walk* calls itself "One page, three minutes" and is meant for the door of the fridge. Two lines were added after it was measured (parks that close, steep edges), so its last lines very probably come out on a second sheet: that the game does not see the street, and where to write about a dangerous place.
And three sentences of the safety pages say more than we do.

## Steps
1. Measure first: the command stands in `tasks/T-168-*.md`, step 4 (`node infra/pages.mjs --draft`, serve `infra/site`, print `/first-walk` and `/es/first-walk` as A4 and as US Letter with `page.pdf`). Count the sheets.
2. `infra/pages.css`, inside of `@media print`: less air, never fewer safety lines and never letters below 9 points. For example cells `1.5pt 8pt 1.5pt 0`, lines of `1.25`, a margin of `9mm 14mm`. Leave room for one more line in both languages: somebody will add it.
3. `e2e/first-walk-paper.spec.ts` prints both languages in both sizes and wants exactly one sheet each. It is red without step 2, and also when somebody adds the next line. It needs no game, only the built pages: look how `infra/pages.mjs` is tested.
4. Look at the four sheets, and at the privacy page, which uses the same rules.
5. `docs/legal/SAFETY_CONCEPT.md`, decision 7: "The map itself is repaired within days" is not true. The place leaves the game within a day, and the *map* is made again every half year (`infra/README.md`, *A wrong or dangerous place on the map*). Write: "The map itself is repaired with its next run, at the latest after half a year,
   and where it matters by hand within days", with a link. One case in `tools/test/promises.test.ts` holds both pages together.
6. The table of the eclipses in the same document names its sources, but nobody has opened these pages: they could only be read through a search engine. Say so in one sentence below the table. In `docs/legal/RELEASE_CHECKLIST.md`, 9.9, one box: "Before the first public test: open the links of the table and compare the first and the last
   contact of 6 February 2027, 2 August 2027 and 26 January 2028". When a time differs by more than a minute, correct `packages/core/src/eclipses.ts` and the table.
7. `tasks/T-213-*.md` makes the first real maps and does not know about steep edges (T-296). Step 1 there: look up every line marked *k* in the table of T-296 in the wiki and the statistics of the map, and correct a wrong word in `apps/server/src/atlas/osm/rules.ts`. Step 4: one of the towns is hilly, find a cliff, a retaining wall and a weir on the map,
   nobody waits within 10 m. `RELEASE_CHECKLIST.md`, 9.1: the town of the first test has a slope or a quay.

## Done when
- [ ] Both languages in both sizes are one sheet each, and a test holds it
- [ ] The pages say what we do, and `npx vitest run --project tools promises documents` is green

## Where it stands
Just started.
