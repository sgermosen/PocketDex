---
id: T-171
title: Put the Tick-Tock Tower into the last globe, once and in sight
phase: 3
tier: sonnet
size: M
area: content
status: open
needs: [T-094]
files: [packages/core/src/look.ts, packages/core/src/content-types.ts, packages/content/src/realms/dreamlight-library.ts, packages/content/src/validate.ts, packages/content/looks/props/tick-tock-tower.json (new), packages/content/looks/briefs/dreamlight-library.json, packages/globe/src/models/props.ts, packages/globe/test/landmark.test.ts (new), docs/STORY_BIBLE.md, docs/guides/ADD_A_GLOBE.md]
verify: npm run typecheck && npx vitest run --project globe && npm run content:check
parts: []
---

## Goal
The whole story walks towards the Tick-Tock Tower, at the end of the Dreamlight Library. On the map it does not exist: scenery is scattered by weight (`PropSpec`), so a tower would stand there twenty times or not at all. A family should see it from far away and walk to it.

## Read first
- `docs/STORY_BIBLE.md`, the part "8 · Dreamlight Library"; stages `dl-11` and `dl-12` in `packages/content/src/realms/dreamlight-library.ts`
- `packages/globe/src/models/props.ts`, all of it; `PropSpec` in `packages/core/src/look.ts`
- `packages/content/looks/README.md`, the part about props

## Steps
1. A globe may have `landmark?: PropSpec`, beside `props`. Its `weight` means nothing. `validate.ts` asks for its recipe as for every other prop.
2. **Where it stands**: `propSteps` places it first, exactly once, and everything else keeps its distance. On green or pavement, at least 8 m from a road, a house and water, between 40 and 70 % of the way to the edge. The same place on every phone of the family (seed of the globe, no `Math.random`). No free place → none, and no error.
3. **The recipe**: a high, slim, slightly crooked clock tower of books and paper, 9 to 12 m, that can be recognised by its outline at 150 m. Its hands stand still until the last stage. Look at it with `npm run preview -w @game/creature-factory`.
4. **Story bible**: two sentences are not what was built. The last Cheer-Off is against *Chronocle*, three guests before it, and Count Hurry and the Rushlings only talk (a guest has to be a creature). Correct "Finale" in part 8, not the stage.
5. `docs/guides/ADD_A_GLOBE.md`: one line about `landmark`.

## Easy to get wrong
- Nobody has to reach it. It may stand on ground that is private in the real world: it is only a picture on the map, no stage asks for it, and no well stands there
- Globes that exist already must not change: without `landmark` exactly the same places as before, a test proves it

## Done when
- [ ] Tests: once and only once on ten invented towns and on the empty meadow, the same on two phones, never in water or in a house, the other props of the other globes as before
- [ ] You have seen it in a picture of the globe from close by and from far away
- [ ] The verify command is green
