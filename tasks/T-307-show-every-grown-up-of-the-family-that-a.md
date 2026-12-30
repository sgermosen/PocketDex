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
files: [packages/core/src/api.ts, apps/server/src/services/orders.ts, apps/mobile/src/features/store/store.ts, apps/server/test/shop/waiting.test.ts, apps/mobile/test/features/store.test.ts, docs/SECURITY.md, apps/server/README.md, apps/mobile/src/features/store/Open.tsx, packages/i18n/src/en/familyStore.ts, packages/i18n/src/es/familyStore.ts, e2e/store.spec.ts, docs/legal/DATA_MAP.md, apps/server/test/shop/orders.test.ts]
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
- [x] You have looked at the store of the second parent in both languages while a payment waits

## Where it stands
**Built, ready for a second pair of eyes (30 December, 15:20 UTC).** The server says `waits` to every grown-up of the family, the store of the second parent counts it, lists it and asks before the same thing is paid a second time. Beyond the steps:
- `buy()` in `Open.tsx` loads the orders before **every** payment, and pays nothing when no answer comes: the page of the second parent may have been open since before the first one chose cash.
- "Paid, and on its way" stood on the card also when something had arrived and a second payment only waited. `isComing()` decides that now.
- The question before a second payment (`familyStore.again`) is true for both parents: "Somebody in your family has chosen it."
- Seen from outside, done: whoever is paused in the very moment of an order gets 403 `suspended` (`needAwake` in `create`, public in `families.ts`). Its test in `shop/orders.test.ts` proves something only on a real PostgreSQL: red there without the line, green with it. In the embedded database the door refuses before.

Checked: `shop/` and `console/too-late` on both databases, `features/store`, `payments`, all 23 tests of `e2e/store.spec.ts` (the 16 that pay or ask again after the last change). Pictures looked at in phone, small and tablet: `father-again`, `father-month`, `father-waits`, and `again` for the question in Spanish.

**What a fresh eye should try first:** `a father does not pay for what the mother has chosen to pay with cash`, and what he reads when the waiting payment has used up the whole limit: then the limit answers before the question does, so he reads only "more than your limit", and finds the reason in the list below.

**Known and left:** between his look and his own sheet lies the question for the grown-up. Whoever chooses cash in exactly these seconds on the other phone is not seen.
