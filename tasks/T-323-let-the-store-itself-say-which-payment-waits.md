---
id: T-323
title: Let Google itself say which payment waits and which one was given up
phase: 2
tier: sonnet
size: S
area: server
status: open
needs: [T-307]
files: [apps/server/src/adapters.ts, apps/server/src/store/google.ts, apps/server/src/services/settlement.ts, apps/server/test/adapters/google-store.test.ts, apps/server/test/shop/waiting.test.ts, apps/mobile/src/services/phone/store.ts, apps/mobile/src/contracts/services.ts, apps/mobile/src/state/payments.ts, apps/mobile/src/features/store/store.ts, apps/mobile/test/phone-store.test.ts, apps/mobile/test/payments.test.ts, apps/mobile/test/features/store.test.ts, apps/server/README.md]
verify: npx vitest run --project server adapters/google-store shop && npx vitest run --project mobile payments phone-store features/store
parts: []
---

## Goal
A payment in cash waits for up to three days. The phone that chose it tells our server so (`POST /v1/shop/orders/:id/waits`), and every grown-up of the family sees it (T-307). Two moments are missing, and in both of them Google knows more than we do:
the family gives the payment up in the Play Store, and its limit stays blocked for the rest of the three days; and the phone closes the app while the sheet of Google is open, so nobody ever hears that a payment waits.

## What is there already
- `waits_until` in `orders`, `wait()` and `cancel()` in `apps/server/src/services/orders.ts`; whoever pays for the same thing without knowing it hears `conflict`
- `notification()` in `apps/server/src/store/google.ts` reads `oneTimeProductNotification` with `notificationType: 1` (paid) and leaves out `2`: *a pending purchase was cancelled*. The test in `google-store.test.ts` with `cancelled` says so
- `paidOrder()` in `apps/mobile/src/services/phone/store.ts` leaves out every purchase that is not `purchased`, also when `getAvailablePurchases()` lists it as `pending`

## Steps
1. `StoreNotice.kind` gets `'givenUp'`. `google.ts` reads the purchase of a message of type 2 from Google and gives this notice only when Google itself says `CANCELLED` and names our order. The message alone proves nothing.
2. `Settlement.notice()`: `givenUp` empties `waits_until` of an order that is `created` or `expired`, and makes a `created` one `expired`. It never touches one that is `paid`, `granted` or `refunded`: messages come late and in any order.
3. The note of the phone that chose cash lives for three days (`payments.onItsWay`), and `withNews()` believes it more than the server. Let the server win once it was told (`told`) and does not say `waits` any more. As long as nobody could tell the server, the note stays the only truth.
4. `StoreService` gets a way to ask for what still waits at Google (order numbers only). `settle()` writes a note for each of them that has none, and `tellWhatWaits()` does the rest. Apple has no such list: there everything stays as it is.
5. The line about the three days in `apps/server/README.md`.

## Done when
- [ ] Server test: given up at Google, and the limit is free at once for both grown-ups. The same message after the money has arrived changes nothing, and one that Google does not confirm neither
- [ ] App test: the app ends while the sheet is open, starts again, and the server hears once that the payment waits
- [ ] App test: the phone that chose cash and the other one show the same *This month* after the payment was given up
