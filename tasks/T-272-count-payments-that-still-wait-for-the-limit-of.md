---
id: T-272
title: Count payments that still wait for the limit of the month
phase: 2
tier: sonnet
size: S
area: server
status: done
needs: []
files: [apps/server/src/services/orders.ts, apps/server/src/routes/shop.ts, apps/server/src/db/migrations/007_waiting_orders.sql (new), apps/server/test/shop/waiting.test.ts (new), apps/mobile/src/state/payments.ts, apps/mobile/test/payments.test.ts, apps/mobile/src/features/store/store.ts, apps/mobile/test/features/store.test.ts, packages/core/src/routes.ts, docs/SECURITY.md, apps/server/README.md]
verify: npx vitest run --project server shop && npx vitest run --project mobile payments features/store
parts: []
---

## Goal
A grown-up sets how much the family may spend in a month, and that number has to be true. A payment can wait for days: somebody pays in cash in a shop (Google), or another grown-up has to say yes (Apple's *Ask to Buy*). The server forgot such an order after an hour, because nobody had paid it. So a family could buy
something for the whole limit, choose cash, and buy as much again an hour later. Found by the review of the purchases on 30 December. Nobody can buy anything yet, so nobody was harmed.

## Read first
- `docs/SECURITY.md` 3, the last three points; `apps/server/README.md`, *An order that nobody has paid*
- `apps/server/src/services/orders.ts`: `COUNTS`, `ORDER_OPEN_MS`; `apps/mobile/src/state/payments.ts`: what the phone notes under `ON_ITS_WAY`
- `apps/mobile/src/features/store/store.ts`: `spentThisMonth` and `fits`, which must say the same as the server

## Steps
1. **The phone tells the server.** `POST /v1/shop/orders/:id/waits`, for grown-ups of that family only, as soon as the store has answered *pending*, and once more with the next network when that failed. Saying it twice makes the wait no longer.
2. **The server counts it** for three days after the order was made (`waits_until`, migration 007): Google gives up a payment in cash after three days, Apple a question to the family after one. It still delivers a late receipt.
3. **The family store counts the same**, so that nobody touches a button and then hears *no*. A new order for the same thing does not push the waiting one aside.
4. The documents say it.

## Easy to get wrong
- The state of the order stays `created` and then `expired`, as today: the job `orders` cleans up as before. Only the sum of the month looks at `waits_until`
- An order that is cancelled in the sheet of the store (`DELETE /v1/shop/orders/:id`) gives the limit back at once, and must never be told as *waits*
- A guest has no orders on a server: nothing may be sent for one

## Done when
- [x] Two days after a payment in cash was begun, the limit of the month still knows it, and four days after it does not (`waiting.test.ts`, also on the real PostgreSQL)
- [x] Without a network the phone tells it later, and only once (`payments.test.ts`)
- [x] The family store shows the same number as the server (`store.test.ts`), and was looked at in the browser with a payment that waits
- [x] `docs/SECURITY.md` and `apps/server/README.md` say it, `npm run check` is green

## Where it stands
**Finished (30 December, 08:30 UTC).** The phone says once that a payment waits (`tellWhatWaits` in `state/payments.ts`, also later when there was no network), the server keeps such an order in the limit of the month for three days (`waits_until`, migration 007), and the family store counts the same.

Checked: `waiting.test.ts` on both databases, `payments.test.ts` and `store.test.ts`, the whole fast check on GitHub for commit `b112c48` (red there are only three files of T-085, which is being built), and five tests of `e2e/store.spec.ts` with a payment that waits. Pictures looked at: `later`, `later-story`,
`again`, `on-its-way`, `father-limit`.

A payment in cash can take longer than three days. Then it no longer counts for the limit, but it is still delivered when it is paid.
