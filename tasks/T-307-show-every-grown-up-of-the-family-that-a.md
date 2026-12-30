---
id: T-307
title: Show every grown-up of the family that a payment still waits, so that nobody pays twice
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 14:01
by: 2026-12-30-a
needs: []
files: [packages/core/src/api.ts, apps/server/src/services/orders.ts, apps/mobile/src/features/store/store.ts, apps/server/test/shop/waiting.test.ts, apps/mobile/test/features/store.test.ts, docs/SECURITY.md, apps/server/README.md, apps/mobile/src/features/store/Open.tsx, packages/i18n/src/en/familyStore.ts, packages/i18n/src/es/familyStore.ts, e2e/store.spec.ts, docs/legal/DATA_MAP.md]
verify: npx vitest run --project server shop/waiting && npx vitest run --project mobile features/store
---

## Goal
One parent chooses to pay with cash, or asks for the yes of somebody else. For up to three days the payment waits. The phone of the other parent knows nothing of it: it shows the ordinary price for the same thing and the same child, without the question "again?", and *This month* shows too little.
That parent pays as well, then the cash arrives: paid twice. Google gives the second payment back after three days by itself, at Apple the family has to ask for it. Real money of a family, so no phone may know less than another one.

## What is there already
- The server knows it: `wait()` in `apps/server/src/services/orders.ts` writes `waits_until` (T-272), but `ORDER_COLUMNS` and `orderInfo()` leave it out, and `OrderInfo` in `packages/core/src/api.ts` has no such field
- The phone knows it only from its own storage: `apps/mobile/src/features/store/use-till.ts` (`withNews(orders, await payments.onItsWay())`) and `state/payments.ts`
- `findOffer()` counts a waiting payment for the limit of the month and refuses only when that is used up

## Steps
1. `OrderInfo` gets `waits?: true`, with the comment "Cash, or the yes of somebody else: it may still cost money".
2. `apps/server/src/services/orders.ts`: `waits_until` into `ORDER_COLUMNS` and `OrderRow`; `list()` says `waits: true` for an order that is created or expired and whose `waits_until` is still ahead.
3. `withNews()` in `apps/mobile/src/features/store/store.ts`: an order with `waits: true` from the server becomes `{ status: 'created', waits: true }`, also without a note of its own. `onItsWay`, `mayCost` and `latest` do the rest: read them, and look at every sentence that the second parent now reads.
   It must be true for somebody who did not pay: "is on its way" is right, "your payment" is not.
4. What if the first parent gave up (`DELETE`), or the three days are over: the second phone sells again at the next look.
5. One sentence in `docs/SECURITY.md`, section 3, and in `apps/server/README.md`.

## Done when
- [x] A test on the server: the second grown-up of the family sees `waits: true` two days later, and no longer after three days or after the first one gave up. Nobody outside of the family sees it
- [x] A test in the app: `withNews(orders that wait, {})` counts for *This month*, and asks "again?" before the same thing is sold for the same child
- [ ] You have looked at the store of the second parent in both languages while a payment waits

## Where it stands
**Built (30 December, 14:06 UTC).** Server, `withNews`, words and documents are in; the tests of the server and of the app are green. Beyond the steps:
- `buy()` in `Open.tsx` loads the orders before **every** payment, and pays nothing when no answer comes: the page of the second parent may have been open since before the first one chose cash.
- "Paid, and on its way" stood on the card also when something had arrived and a second payment only waited. `isComing()` decides that now.
- The question before a second payment (`familyStore.again`) is true for both parents: "Somebody in your family has chosen it."

**Next step:** `npm run e2e -- store`, then look at `father-again`, `father-month` and `father-waits` in `.shots/store`, in both languages.

**Seen from outside** (the lead, 15:10 UTC, from the second look at the server), one line in your `orders.ts`: `create` asks `needVerified` behind the lock of the family, but not once more whether the one who buys is paused by now. `Families.needAwake(t, session.playerId)` does exactly that and is private; make it public. Test as in `apps/server/test/console/too-late.test.ts`, with `duringChange`: the pause holds the family,
the order waits behind it, the answer is 403 `suspended`, and there is no order.
