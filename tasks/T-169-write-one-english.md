---
id: T-169
title: Write one English everywhere, and say in the story bible which one
phase: 3
tier: haiku
size: S
area: content
status: done
needs: []
files: [docs/STORY_BIBLE.md, packages/content/src/realms/*, packages/content/src/festivals/*, packages/content/src/cosmetics.ts, packages/i18n/src/en/*, docs/store/LISTING_EN.md]
verify: npm run content:check && npx vitest run --project content && npx vitest run --project i18n && npm run store:check
parts: []
---

## Goal
The English texts are British almost everywhere (colour, neighbours, trousers, lorry, biscuit), with a few American words between them. A parent sees that as a mistake. Nothing says which one is right, so every new text decides for itself.

## Steps
1. **`docs/STORY_BIBLE.md` 3**, below the table, three lines: we write **British English**, because the puns need it (Covertorch, Vocabulorry, Staroplane) and most of the texts are so already. We avoid words that an American child does not know, unless the picture explains them. The store page for the USA may have other search words (`docs/store/LISTING_EN.md`).
2. **Find the others**: `git grep -nwiE "color|favorite|neighbor|flashlight|pants|candy|cookies?|sidewalk|diaper|mom|gray|center|stove" -- packages/content/src packages/i18n/src/en`. Only texts count, never code, ids or CSS.
3. **Keep on purpose**, and write it into the story bible: *zucchini* (Zucchinini and Zuccolosso live from it), *Ice Pop* (the festival has it in its name, and the British word is a brand in some countries).
4. **One line more:** `packages/content/src/realms/puddle-harbor.ts:353`, the trick of Wheezebra is called "Very Rude Noise". `docs/store/AGE_RATING.md` says that the only rude noise is gone, and its mischief says "a very silly noise" already. Make it "Very Silly Noise".

## Easy to get wrong
- Ids stay as they are (`color-day`)
- Do not touch the Spanish files. The Spanish trick of Wheezebra is good already

## Done when
- [x] The search of step 2 finds only what step 3 names
- [x] The verify command is green

## Where it stands
Done. The texts were British already; what is kept on purpose stands in `docs/STORY_BIBLE.md` 3 (also *Cozy*, *Backyard* and *stove*). The words of the store page for the USA (`mom`) are search words and stay.
