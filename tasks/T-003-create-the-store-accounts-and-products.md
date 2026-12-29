---
id: T-003
title: Create the store accounts and products
phase: 3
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

The walk with families (T-004) needs the test tracks of both stores, so this comes before it. **Plan the days:** a new account of a person or a company is checked for days, and Apple looks at the first build before anybody outside of the team may use it.

## Steps
1. Follow `docs/DEPLOYMENT.md`, chapter accounts, from top to bottom.
2. Create one product per family offer in `offers.ts`. The ids of the stores use underscores: `npx tsx infra/store-products.ts` prints them.
3. Put the credentials into the secret store of the server, never into git.

## Done when
- [ ] A sandbox purchase works on a real iPhone and on a real Android phone
- [ ] The server runs with `APP_ENV=production` without complaints
