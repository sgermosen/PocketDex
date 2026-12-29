---
id: T-017
title: Translate Snowdrift Lane into Portuguese
phase: 5
tier: local
size: S
area: translation
status: open
needs: [T-010]
files: [packages/content/src/pt/snowdrift-lane.ts (new), packages/content/src/realms/snowdrift-lane.ts]
verify: npx tsx tools/content-check.ts --language=pt --only=snowdrift-lane
---

## Goal
Families in Brazil should meet the creatures of Snowdrift Lane in their own language.

## Steps
1. Read `docs/guides/TRANSLATE.md` and section 3 of `docs/STORY_BIBLE.md`.
2. Use the Spanish file `packages/content/src/es/snowdrift-lane.ts` as the pattern: copy it to `pt/`, keep every id, replace the texts. The English source is `packages/content/src/realms/snowdrift-lane.ts`.
3. Translate the joke, not the words. Names stay unless a child could not say them.
4. Add the file to `globes` in `packages/content/src/pt/index.ts`.

## Done when
- [ ] All 40 creatures and 12 stages have texts
- [ ] The verify command prints 0 errors
