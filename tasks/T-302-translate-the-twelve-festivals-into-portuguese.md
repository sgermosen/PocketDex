---
id: T-302
title: Translate the twelve festivals into Portuguese
phase: 5
tier: haiku
size: M
area: translation
status: open
needs: [T-010]
files: [packages/content/src/pt/<festival>.ts (new), packages/content/src/festivals/*.ts]
verify: for f in color-day first-day-brave harvest-thanks home-lights ice-pop-parade kind-masks kindness-week lantern-friends long-light moon-journey seed-and-spark together-days; do npx tsx tools/content-check.ts --language=pt --only=$f || exit 1; done
---

## Goal
The twelve festivals of the year speak Portuguese, each with its four guests, its name and its story. The eight globes are T-011 to T-018, and nobody had thought of the festivals.

## Steps
1. Read `docs/guides/TRANSLATE.md`, the table *Words that are fixed in Portuguese* in it (T-010 makes it), and section 3 of `docs/STORY_BIBLE.md`.
2. For one festival after the other: copy `packages/content/src/es/<festival>.ts` to `pt/`, keep every id, replace the texts. The English source is `packages/content/src/festivals/<festival>.ts`, the Spanish file only shows the shape.
3. **The seasons are turned round.** Long Light (June) and Ice Pop Parade (August) are in the Brazilian winter, Home Lights is in its summer. The days stay the same for everybody, so write texts that are right on both halves of the earth: the longest *or shortest* day,
   an ice lolly for a warm day *or* because it tastes good anyway. The Spanish texts had to do the same for Argentina and Chile: look there first.
4. Translate the joke, not the word. A name with a joke that no child in Brazil hears gets a new one, with the reason in a comment beside it: see step 2 of the guide.
5. Add each file to `festivals` in `packages/content/src/pt/index.ts`.
6. After each festival: `npx tsx tools/content-check.ts --language=pt --only=<festival>`.

## Done when
- [ ] All 48 guests and twelve festivals have texts, and the verify command ends with 0 errors
- [ ] No text says that it is warm, cold, light or dark outside because of the month
