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
4. **Look in the sandbox whether the app finds `keeper_pass_30`.** It is a "non-renewing subscription" at Apple, and nobody has tried yet whether our purchase library lists that kind. If it is missing, make it a consumable (`docs/store/README.md` 4, the table of products).
5. Apple may ask for a button "Restore purchases" for looks. The answer is prepared in `docs/store/REVIEW_NOTES.md`. If it is not enough, write a task for the button on the same day.
6. **Look whether Google tells us about a payment when the phone does not** (from T-167, nobody has seen it with the real Google yet): `docs/DEPLOYMENT.md` 3.4, _Do they arrive?_, then the slow test card at the end of chapter 5.

## Done when
- [ ] A sandbox purchase works on a real iPhone and on a real Android phone
- [ ] A purchase with Google's slow test card arrives although the app was closed at once
- [ ] The server runs with `APP_ENV=production` without complaints
