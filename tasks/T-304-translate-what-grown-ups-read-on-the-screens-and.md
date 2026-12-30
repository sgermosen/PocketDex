---
id: T-304
title: Translate what grown-ups read, on the screens and in letters, into Portuguese
phase: 5
tier: haiku
size: L
area: translation
status: open
needs: [T-303]
files: [packages/i18n/src/pt/*.ts (new), apps/server/src/services/letters.ts, apps/server/src/services/approval-texts.ts, apps/server/src/mail/texts.ts, apps/server/src/routes/link-texts.ts, apps/mobile/plugins/texts/pt.json (new), apps/mobile/src/services/grown-up/number-words.ts]
verify: npm run typecheck -- i18n server mobile && npm test -- --project i18n && npx vitest run --project server mail letters links
---

## Goal
A grown-up in Brazil reads the settings, the consent, the letters and the questions of the phone in Portuguese, politely ("você", never "tu"), without a single English line in between.

## Steps
1. The screens first: `packages/i18n/src/pt/` gets `account`, `approvals`, `family`, `familyStore`, `pairing`, `parents`, `placeGlobe`, `problems`, `rules` and `settings`, as T-303 did it with the others.
   What a button promises must stay exactly true: read the English comment above a text before you make it shorter.
2. The letters: `apps/server/src/services/letters.ts` (type `Words`, and the lists `WHY` and `GOT_IN`), `services/approval-texts.ts`, `mail/texts.ts` (`MailLanguage`, `mailLanguage`) and the pages behind the links, `routes/link-texts.ts`.
   All of them are written as `'en' | 'es'`: give them one type for all in one place, and add `pt`. **`mailLanguage` must not choose `pt` before T-306**, so that nobody gets a letter in a language that the app does not speak.
3. The letter that asks for the consent repeats `docs/legal/es/parental-consent.md` word by word. Its Portuguese words come from T-305: until then leave those two texts out and write so under *Where it stands*.
4. The questions of the phone: `apps/mobile/plugins/texts/pt.json`, same keys as `es.json`. Not yet used in `app.config.ts` (T-306).
5. The question for grown-ups counts in words: `apps/mobile/src/services/grown-up/number-words.ts`. Portuguese joins with "e" (*quarenta e dois*) and has "dezesseis" in Brazil, not "dezasseis". The tests of that folder try every number.
6. Somebody who speaks Portuguese reads all of it once. A wrong word in a letter about a child is worse than an English one.

## Done when
- [ ] `npm run missing -w @game/i18n` names nothing for Portuguese
- [ ] Every letter and link page has Portuguese words, and nobody receives them yet
- [ ] A person who speaks Portuguese has read the letters and the consent
