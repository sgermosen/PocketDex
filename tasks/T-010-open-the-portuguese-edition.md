---
id: T-010
title: Open the Portuguese edition
phase: 5
tier: sonnet
size: M
area: translation
status: open
needs: []
files: [docs/guides/TRANSLATE.md, packages/content/src/pt/index.ts (new), packages/content/src/pt/shared.ts (new), packages/content/src/languages.ts, packages/content/src/words.ts, packages/content/src/validate.ts, packages/content/test/support/sentences.ts]
verify: npm run typecheck -- content && npx vitest run --project content words && npx tsx tools/content-check.ts --language=pt --only=shared
---

## Goal
Brazil is one of the largest markets for family games. This task decides the words of the Portuguese edition and creates the frame that the eight globe tasks fill. Nobody sees it yet: the app offers a language only when it is in `LANGUAGES`, and that comes last.

## Steps
1. Read `docs/guides/TRANSLATE.md` and `packages/content/src/translate.ts`.
2. **Decide the words first**, in a table *Words that are fixed in Portuguese* in `docs/guides/TRANSLATE.md`: the same rows as the Spanish one, the twelve elements, the eight moods, the three rings. Small models copy these words 320 times. Write behind each doubtful one why.
   On 30 December 2026 a small model chose without a table: its lantern was a "farol", which is a lighthouse, a headlight or a traffic light in Brazil, and its soft spot was a weak girl.
3. Copy `packages/content/src/es/index.ts` and `es/shared.ts` to `pt/`. Leave the maps `globes` and `festivals` empty for now.
4. Translate `shared.ts` (items, looks, offers, quests, seed pools) from the English source in `items.ts`, `cosmetics.ts`, `offers.ts`, `quests.ts`. Every word of the table exactly.
5. Add `pt` to `translations` in `packages/content/src/languages.ts` and to `ROOM` in `validate.ts` how much longer than English a text may be.
6. The words that we never write in Portuguese come into `FORBIDDEN_WORDS` and `HEARD_IN_NAMES` in `packages/content/src/words.ts`, for every reason in `WHY_NOT`, as step 4 of the guide says. The test is red until `EVERY_KIND` has a Portuguese sentence for each kind and the list refuses it.
   That same list let these through: "Apresse-se!", "Restam só 3 horas!", "Seu Brumigo está com saudades de você.", "Volte todos os dias para ganhar um presente." And it refused "Uma planta que cresce depressa", which is innocent.

## Not in this task
The eight globes (T-011 to T-018), the twelve festivals (T-302), what a child reads on the screens (T-303), what grown-ups read there and in letters (T-304), the legal texts and the stores (T-305), and at the very end the line in `LANGUAGES` with all that belongs to it (T-306).
Before that a native speaker reads the table and both lists of words.

## Done when
- [ ] `--language=pt` lists only missing globes and festivals, `--only=shared` nothing
- [ ] The table has every row of the Spanish one, and `shared.ts` uses exactly its words
