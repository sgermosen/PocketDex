---
id: T-326
title: Show before a walk who may wander by today
phase: 2
tier: sonnet
size: M
area: app
status: open
needs: [T-032]
files: [apps/mobile/src/features/quests/Around.tsx (new), apps/mobile/src/features/quests/around.ts (new), apps/mobile/src/features/quests/QuestsScreen.tsx, apps/mobile/test/features/quests.test.ts, packages/i18n/src/en/quests.ts, packages/i18n/src/es/quests.ts, e2e/quests.spec.ts, docs/ENGAGEMENT.md, docs/UX_BLUEPRINT.md]
verify: npx vitest run --project mobile quests && npm run e2e -- quests
parts: []
---

## Goal
Chance decides who wanders by. That is the only luck in this game, and it should be luck with open eyes: before a walk a family can see who is likely to come. A child says "today I want to meet the one with the hat", a father sees why the evening is worth a walk, and
nobody hopes for something that cannot come.

## Read first
- `docs/ENGAGEMENT.md` 1, the row *Surprise rewards*. The first charter promised "with a forecast", and `docs/research/03-engagement-psychology.md` says why: a chance that is shown is a weather report, one that is hidden is a slot machine
- `packages/core/src/spawn.ts`: `forecast(content, view, clock, ring, count?)` gives the most likely Brumigos of one ring with their share, for this hour, this region, this globe, festival guests included. `packages/core/test/spawn.test.ts` proves "the forecast is the truth"
- `apps/mobile/src/features/album/SpeciesScreen.tsx`: the clue of one page (ring, favourite time, festival). That is all a family can see today

## What is there already
- The rule and its test. No screen uses it: it was found on 30 December, when the charter was compared with the running game (T-038)
- `<Portrait species look="friend" | "shape" | "misted">`: whoever is not in the album yet is a dark shape, as on its page there
- The quest board (`features/quests`), one touch from the sleeping globe and from the walk

## Steps
1. `around.ts`, pure: two for each ring, porch, meadow and edge, in this order. Nobody twice. Known ones and new ones as they come, no sorting by rarity
2. `Around.tsx` on the quest board, below the quests: *Who may wander by*, three pairs of faces, below each pair the place in the words of the album (*close to the porch*, *in the meadow*, *at the edge*). A touch on a face opens its page (`species`)
3. It asks for the hour of the phone when the board opens, and once more when it comes back into view. In the evening others stand there than at noon
4. Texts in both languages, and one sentence for the reader aloud: names of those who are known, "somebody new" for the others
5. The row in `docs/ENGAGEMENT.md` says *with a forecast on the quest board* again, and `docs/UX_BLUEPRINT.md` 10 (`quests`) gets one line

## Easy to get wrong
- **May, never will.** No per cent, no stars, no word like "rare" or "only today": that would be a bait (rules E1 and E10). The forbidden words are in `packages/content/src/words.ts`
- A legend is not in the list before the globe is bright. `forecast` takes care of that: do not add it "as a surprise"
- The three favourites of a region depend on where the globe stands. The list stays on the phone, like everything that is made from the place (`docs/adr/003`): no log, no number for us, no picture of it in a report
- The board is a sheet and gets longer: on 320 x 568 the first quest must still be seen when it opens, and a present that waits comes first
- Before a globe is placed there is no region. `forecast` works all the same

## Done when
- [ ] The six faces are the most likely ones of `forecast`, two for each ring, at noon and in the evening (unit test)
- [ ] Whoever is new is a shape without a name, for eyes and for ears (`e2e/quests.spec.ts`)
- [ ] Pictures in both languages, on small, phone and tablet, were looked at: nothing is cut, and the quests are still the first thing that one sees
- [ ] `docs/ENGAGEMENT.md` and `docs/UX_BLUEPRINT.md` say it

## Where it stands
Nobody has begun. The task was written by *charter* of T-038 on 30 December. **Next step:** `around.ts` with its test.
