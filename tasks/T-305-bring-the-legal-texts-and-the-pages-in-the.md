---
id: T-305
title: Bring the legal texts and the pages in the stores into Portuguese
phase: 5
tier: human
size: M
area: translation
status: open
needs: [T-304]
files: [docs/legal/pt/*.md (new), docs/COMPLIANCE.md, docs/store/LISTING_PT.md (new), docs/store/notes/, tools/legal-texts.mjs]
verify: node tools/legal-texts.mjs --check
---

## Goal
The nine legal texts and the page in the stores exist in Portuguese, and a lawyer in Brazil has said what its law for children online changes in them. A small model may write the first draft, a person answers for it.

## Steps
1. Read section 4.4 of `docs/COMPLIANCE.md` and the lines L5 and L6 of section 9. Law 15.211/2025 asks for tools for parents, for a yes before a child has contact with others, forbids whatever keeps children longer and wants a representative in the country.
   Ask the lawyer exactly these two lines, with our texts beside them.
2. Draft: copy `docs/legal/es/*.md` to `docs/legal/pt/`, keep every heading, placeholder and `version`. `docs/legal/es/before-the-first-walk.md` must fit on one sheet of paper, the Portuguese one too.
3. The lawyer reads the draft. Changes that are true for everybody go into the English and the Spanish text as well, with a new version: see `docs/legal/README.md`.
4. The page in the stores: `docs/store/LISTING_PT.md` after the pattern of `LISTING_ES.md`. The names of globes and festivals come from `packages/content/src/pt/`, the numbers of letters from `npm run store:check`.
5. The language comes into `LANGUAGES` of `tools/legal-texts.mjs` only with T-306.

## Done when
- [ ] Nine texts and the store page exist, and a lawyer has read the texts
- [ ] The lines L5 and L6 in `docs/COMPLIANCE.md` have an answer with a date
