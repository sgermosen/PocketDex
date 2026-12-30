---
id: T-010
title: Open the Portuguese edition
phase: 5
tier: haiku
size: S
area: translation
status: open
needs: []
files: [packages/content/src/pt/index.ts (new), packages/content/src/pt/shared.ts (new), packages/content/src/languages.ts, packages/content/src/es/shared.ts, packages/content/src/words.ts, packages/content/src/validate.ts, packages/content/test/support/sentences.ts]
verify: npm run typecheck && npx vitest run --project content words && npx tsx tools/content-check.ts --language=pt
---

## Goal
Brazil is one of the largest markets for family games. This task creates the frame that the eight globe tasks fill.

## Steps
1. Read `docs/guides/TRANSLATE.md` and `packages/content/src/translate.ts`.
2. Copy `packages/content/src/es/index.ts` and `es/shared.ts` to `pt/`. Leave the maps `globes` and `festivals` empty for now.
3. Translate `shared.ts` (items, looks, offers, quests, seed pools) from the English source in `items.ts`, `cosmetics.ts`, `offers.ts`, `quests.ts`.
4. Add `pt` to `translations` in `packages/content/src/languages.ts` and to `ROOM` in `validate.ts` how much longer than English a text may be. The words that we never write in Portuguese come into `FORBIDDEN_WORDS` in `packages/content/src/words.ts`, for all four reasons,
   and for each of them a bad and a good sentence into `packages/content/test/support/sentences.ts`. A test is red as long as a language has no list.
5. **Four places outside of the two packages** that need the language too: `apps/mobile/src/services/grown-up/number-words.ts` (a test tells), `apps/mobile/plugins/texts/pt.json` (the questions of the phone), the letters and link pages of the server (`apps/server/src/services/letters.ts`, `routes/link-texts.ts`, `mail/texts.ts`), `WORDS` in `infra/pages.mjs`. `docs/guides/TRANSLATE.md` lists them (T-164). Letters may stay English at first, the other three may not.
6. Add the language to `LANGUAGES` in `packages/i18n/src/locale.ts` and translate `packages/i18n/src/en/common.ts` into `pt/common.ts`.

## Done when
- [ ] The checker lists only missing globes and festivals
- [ ] The language can be chosen in the settings screen
