---
id: T-003
title: Create the store accounts and products
phase: 4
tier: human
size: L
area: ops
status: open
needs: []
files: [docs/DEPLOYMENT.md, packages/content/src/offers.ts]
verify: npm run content:check
---

## Goal
Payments, genuine-app proofs and releases need accounts that belong to a legal person.

## Steps
1. Follow `docs/DEPLOYMENT.md`, chapter accounts, from top to bottom.
2. Create one product per family offer in `offers.ts`. The ids of the stores use underscores: `npx tsx infra/store-products.ts` prints them.
3. Put the credentials into the secret store of the server, never into git.

## Done when
- [ ] A sandbox purchase works on a real iPhone and on a real Android phone
- [ ] The server runs with `APP_ENV=production` without complaints
