---
id: T-309
title: Keep the page for the fridge on one sheet, and promise only what the maps can do
phase: 1
tier: sonnet
size: S
area: docs
status: taken
since: 2026-12-30 14:01
by: 2026-12-30-a
needs: []
files: [infra/pages.css, infra/pages.mjs, tools/test/first-walk-paper.test.ts (new), docs/legal/SAFETY_CONCEPT.md, docs/legal/RELEASE_CHECKLIST.md, tools/test/promises.test.ts, tasks/T-213-make-the-maps-of-ireland-and-spain.md]
verify: npx vitest run --project tools promises documents first-walk-paper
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
- [x] Both languages in both sizes are one sheet each, and a test holds it
- [x] The pages say what we do, and `npx vitest run --project tools promises documents` is green

## Where it stands
**Built on 30 December 2026 (14:06 UTC), everything in the steps. Nobody else has looked at it yet.**

- **Measured before:** only the English A4 page was still one sheet. English on Letter and Spanish on both had two.
- **Now** one sheet each, looked at, with the letters of this container (Inter). Room left: English 40 mm (A4) and 23 mm (Letter), Spanish 25 mm and 15 mm. One more line of two rows takes 9 mm. No letters below 9 points.
- **Step 3 is a test of `tools` and not of `e2e`:** it needs no game, takes two seconds, and GitHub runs it after every push. `tools/test/first-walk-paper.test.ts` makes the pages in a copy, so `infra/site` and `operator.env` of a computer
  stay as they are. With the old rules it is red three times
- **Changed beside the steps:** the paper has no fixed size any more, because `size: A4` made a printer in America shrink the page. On paper Verdana is left out, its wide letters took a second sheet in Spanish. A line to tick off has its box and no dot
  in front of it any more (`infra/pages.mjs`), also on the screen
- **The privacy page** prints completely, three sheets in English and four in Spanish, looked at
- **Not done, on purpose:** the links of the eclipse table are not opened, the network of this session refuses them. That is the new box in checklist 9.9
- **To look at first:** the page from a real printer with Trebuchet (Windows, Mac). These letters are not in this container, so nobody has seen that
