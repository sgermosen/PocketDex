---
id: T-308
title: Tell the grown-ups in the app that the profile of their child is paused
phase: 1
tier: haiku
size: S
area: app
status: taken
since: 2026-12-30 14:00
by: 2026-12-30-a
needs: []
files: [apps/mobile/src/features/account/Manage.tsx, apps/mobile/src/features/account/ChildPage.tsx, apps/mobile/src/features/parents/use-days.ts, apps/mobile/src/features/parents/ChildCard.tsx, apps/mobile/src/features/store/Open.tsx, e2e/account.spec.ts, e2e/store.spec.ts]
verify: npm run typecheck -- mobile && npm run e2e -- account store
---

## Goal
When the support team pauses the profile of a child (T-088), the phone of the child says so. On the phone of its parents the child looks as always: in the account, in the grown-ups' room and in the family store. The only word is the letter, and without a confirmed address nobody gets one.
Whoever then buys something for this child reads "Not on sale right now, or already there.", which is not true.

## What is there already
- The server sends the mark: `suspended: true` at a member, only to a grown-up of the family (`apps/server/src/services/families.ts`, type in `packages/core/src/api.ts`). No screen reads it
- The sentence exists in both languages: `problemText(t, 'suspended')`, "Our support team has paused this profile. A grown-up can write to {email}."

## Steps
1. `features/account/Manage.tsx`: below the name of a paused child stands this sentence instead of the age.
2. `features/account/ChildPage.tsx`: the same sentence as a `Note` with the information sign, above the rows.
3. `features/parents/use-days.ts` keeps `suspended` when it picks the fields, and `ChildCard.tsx` shows the sentence below the name, also to a screen reader (`said`).
4. `features/store/Open.tsx`, `instead()`: when the chosen child is paused, this sentence stands there *instead of the button with the price*, before anybody pays.
5. **Never the reason.** For the reason `danger` nobody gets a letter on purpose, because a grown-up of this family may be the danger. The plain mark is all right even then: the phone of the child says it already. No other words, no day, no hint which colleague did it.

## Done when
- [ ] Tests in `e2e/account.spec.ts` and `e2e/store.spec.ts`: a family whose child is paused reads the sentence in the account, on the page of the child, in the grown-ups' room and in the store, and finds no button with a price for this child
- [ ] For a brother or a sister of this child nothing is different
- [ ] You have looked at the four pictures in both languages, also with large letters on a small phone

## Where it stands
Just started.
