---
id: T-306
title: Open the Portuguese edition for every phone
phase: 5
tier: sonnet
size: M
area: translation
status: open
needs: [T-011, T-012, T-013, T-014, T-015, T-016, T-017, T-018, T-302, T-303, T-304, T-305]
files: [packages/i18n/src/locale.ts, packages/i18n/src/format.ts, packages/i18n/src/translator.ts, packages/i18n/src/nicknames.ts, packages/i18n/src/compare.ts, packages/content/src/languages.ts, apps/mobile/app.config.ts, apps/mobile/src/contracts/legal.ts, apps/mobile/assets/towns.data, apps/server/src/mail/texts.ts, infra/pages.mjs, infra/store-products.ts, tools/legal-texts.mjs, tools/native-privacy.mjs, tools/playable/words.json, tools/album-page/words.json, e2e/portuguese.spec.ts (new), e2e/support/game.ts]
verify: npm run check && npm run e2e -- portuguese spanish
---

## Goal
A phone that speaks Portuguese starts the game in Portuguese. This is the last step, because from this moment every phone offers the language: nothing may be missing any more.

## Steps
1. `npm run missing -w @game/i18n` and `npm run content:check -- --language=pt` name nothing. Otherwise stop here.
2. `{ id: 'pt', name: 'Português' }` in `LANGUAGES` of `packages/i18n/src/locale.ts`. Now `npm run typecheck` names what belongs to a language: months and weekdays in `format.ts`, `TREES` in `translator.ts`, the numbers in words. Take `pt` out of `BEGUN` in `compare.ts` and put it into `TRANSLATIONS`.
3. What no check finds, one by one: `nicknames.ts` (1600 names, none rude in Brazil *or* Portugal), `apps/mobile/app.config.ts` (texts of the phone), `mailLanguage` in `apps/server/src/mail/texts.ts`, the language of the pages in `apps/server/src/routes/links.ts`,
   `LANGUAGES` in `infra/pages.mjs` and `tools/legal-texts.mjs`, `infra/store-products.ts`, `tools/native-privacy.mjs`, both `words.json`.
4. `npm run towns` once, and commit `apps/mobile/assets/towns.data`: it has the names of the countries in every language.
5. Play it: `e2e/portuguese.spec.ts` after the pattern of `e2e/spanish.spec.ts` (no name is cut on the smallest phone, no English word on any screen), and the pictures of all screens in Portuguese with the largest letters. Portuguese is about as long as Spanish.
6. Look at every picture yourself. Then `docs/ROADMAP.md` section 6 and `README.md` say three languages.

## Done when
- [ ] A phone set to `pt-BR` and one set to `pt-PT` start in Portuguese, and nothing on 38 screens is English
- [ ] `npm run check` is green with three languages
- [ ] Somebody who speaks Portuguese has played the first day
