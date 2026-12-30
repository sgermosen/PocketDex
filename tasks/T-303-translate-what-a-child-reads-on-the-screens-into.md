---
id: T-303
title: Translate what a child reads on the screens into Portuguese
phase: 5
tier: haiku
size: L
area: translation
status: open
needs: [T-010]
files: [packages/i18n/src/pt/*.ts (new), packages/i18n/src/compare.ts, packages/i18n/test/texts.test.ts, packages/i18n/scripts/missing.mjs]
verify: npm run typecheck -- i18n && npm test -- --project i18n && npm run missing -w @game/i18n
---

## Goal
Everything that a child reads on the screens exists in Portuguese: about 12,000 words in 24 files. Nobody sees it yet, because the app offers a language only when it is in `LANGUAGES` (T-306).

## Steps
1. **A place for a language that is not ready.** `TRANSLATIONS` in `packages/i18n/src/compare.ts` takes only languages of `LANGUAGES`, so the tests cannot see yours. Put a second list beside it:
   `export const BEGUN: Record<string, object> = { pt };` with the comment "Languages that nobody can choose yet: their tests ask for everything but completeness".
   In `packages/i18n/test/texts.test.ts` the group `describe.each(trees)` (form, hyphens, words that we do not write, nicknames) goes through both lists. The test *has the same texts with the same parameters as English* asks a begun language only that
   `extra` and `different` are empty. `packages/i18n/scripts/missing.mjs` prints the begun ones too, but ends with 1 only because of a finished one.
2. Read `docs/guides/TRANSLATE.md` and the table *Words that are fixed in Portuguese*. The rules that surprise: a button has at most 18 characters, a bubble 140, `{name}` and `{count}` stay as they are, and `{ one, other }` stays a pair.
3. Copy `packages/i18n/src/es/<area>.ts` to `pt/` and replace the texts, area by area, in this order. The English file is the source, its comments say where a text stands:
   `common`, `shell`, `home`, `onboarding`, `story`, `encounter`, `outing`, `saga`, `album`, `creature`, `garden`, `match`, `games`, `quests`, `bag`, `shop`, `wardrobe`, `photo`, `festival`, `gifts`, `friends`, `trade`, `together`, `ar`.
4. After each area: the verify command. Save after each area, too: whoever continues begins at the next one.
5. The texts in a sentence with a name in the middle ("{name} is waiting for you") must be right for a girl, a boy and a Brumigo: turn the sentence instead of writing "o(a)".

## Done when
- [ ] The 24 areas above stand in `packages/i18n/src/pt/`, and `npm run missing -w @game/i18n` names no key of them
- [ ] The tests of the package are green, also those for words that we never write
