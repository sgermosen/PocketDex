---
id: T-010
title: Open the Portuguese edition
phase: 5
tier: haiku
size: S
area: translation
status: open
needs: []
files: [packages/content/src/pt/index.ts (new), packages/content/src/pt/shared.ts (new), packages/content/src/index.ts, packages/content/src/es/shared.ts]
verify: npm run typecheck && npx tsx tools/content-check.ts --language=pt
---

## Goal
Brazil is one of the largest markets for family games. This task creates the frame that the eight globe tasks fill.

## Steps
1. Read `docs/guides/TRANSLATE.md` and `packages/content/src/translate.ts`.
2. Copy `packages/content/src/es/index.ts` and `es/shared.ts` to `pt/`. Leave the maps `globes` and `festivals` empty for now.
3. Translate `shared.ts` (items, looks, offers, quests, seed pools) from the English source in `items.ts`, `cosmetics.ts`, `offers.ts`, `quests.ts`.
4. Add `pt` to `translations` in `packages/content/src/index.ts` and the forbidden words in Portuguese to `LANGUAGES` in `validate.ts`.
5. Add the language to `LANGUAGES` in `packages/i18n/src/locale.ts` and translate `packages/i18n/src/en/common.ts` into `pt/common.ts`.

## Done when
- [ ] The checker lists only missing globes and festivals
- [ ] The language can be chosen in the settings screen
