---
id: T-311
title: Refuse sweets as the soft spot of somebody gloomy, and bring four briefs in line
phase: 2
tier: haiku
size: S
area: content
status: open
needs: []
files: [packages/content/src/validate.ts, packages/content/test/mistakes.test.ts, docs/guides/ADD_A_CREATURE.md, packages/content/looks/briefs/*.json]
verify: npm run content:check && npx vitest run --project content mistakes
---

## Goal
No Brumigo teaches a child that sweets help against sadness. Today none does: of 39 gloomy ones none has `sweet` as its own soft spot, because four writers agreed on it. Only their finished tasks say so, and the next writer will not read them. It is a rule now (journal of 30 December 2026).

## Steps
1. `packages/content/src/validate.ts`, where the own soft spots are checked: a creature whose feeling is `gloomy` and whose own soft spot is `sweet` is an **error**: "is sweet for somebody gloomy, and nobody eats against being sad". A creature whose *element* asks for something sweet is not touched.
   T-280 may still hold this file: ask `node tools/status.mjs`, and add only your lines.
2. One more line in `packages/content/test/mistakes.test.ts`, *the check of own soft spots refuses*. It has to be red before step 1.
3. `docs/guides/ADD_A_CREATURE.md`, where it says what a soft spot must not be: "and never something sweet for somebody gloomy".
4. Four sheets of briefs describe pictures that no longer exist, because strangers found them frightening and they were repaired (T-090, T-091). Whoever draws one again reads the brief first and brings the old picture back. Change only the sentences that contradict the finished sticker in `build/assets/creatures/<id>.webp`,
   in `packages/content/looks/briefs/`: `pouradox` and `swoonflower` (`backyard-wilds.json`), `snowkay` (`snowdrift-lane.json`), `danglodon` (`echo-attic.json`), `squintillion` (`dreamlight-library.json`). The right words stand in T-090, *What the judge changed*, and T-091, *Where it stands*.
   Look at the stickers of the other creatures named there as well.

## Done when
- [ ] The check refuses it, the guide says it, and `npm run content:check` has 0 errors
- [ ] Each brief that you changed describes the sticker that you looked at

**Seen from outside** (30 December, 14:13 UTC): when you are in `validate.ts` anyway, the sentence *"... is a shop item but no offer contains it"* does not say what to do. Better: *"... is a shop item but no offer contains it: give it a price in WARDROBE_PRICES (offers.ts)"*. Somebody who added a hat searched for that.
