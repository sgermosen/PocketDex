---
id: T-167
title: Let no payment and no proof of a phone get stuck when a store does not answer
phase: 2
tier: sonnet
size: M
area: server
status: done
needs: [T-078]
files: [apps/server/src/services/devices.ts, apps/server/src/services/settlement.ts, apps/server/src/services/orders.ts, apps/server/src/adapters.ts, apps/server/src/store/google.ts, apps/server/src/config.ts, apps/server/test/adapters/google-store.test.ts, apps/server/test/adapters/fake-google.ts, apps/server/test/accounts/login.test.ts, apps/server/test/shop/settlement.test.ts, apps/server/test/config.test.ts, apps/server/test/db.test.ts, apps/server/test/build.test.ts, apps/server/README.md]
verify: npx vitest run --project server adapters shop config accounts/login && npm run typecheck
parts: []
---

## Goal
Three small holes, all found by reading the code. A family that has paid must keep what it bought, also when its phone falls into the sea a second later. And a phone must not be refused because Apple or Google had a bad minute.

## Read first
- `apps/server/src/services/settlement.ts`, all of it. `purchaseNotice` in `apps/server/src/store/google.ts`
- `attest`, `takeChallenge` and `verifyProof` in `apps/server/src/services/devices.ts`
- Step 8 of [T-085](T-085-help-families-from-the-console.md): `again` in the same `StoreNotice`

## Steps
1. **A store service that is silent is no bad phone.** `attest()` uses up the challenge first and then calls `verifier.register` without a `catch`: when Google does not answer, the family gets an error 500 and the challenge is gone. Do it like `verifyProof`: log it, `throw refuse('busy', undefined, { retryAfter: 5 })`, and give the challenge back (put the same row in again, with its old end). Use it up **before** the call as today, otherwise two requests at the same moment could use it twice.
2. **Google purchases whose phone never comes back.** Google pays back a purchase that nobody has acknowledged after three days. We acknowledge in `finish(order, receipt)`, and only with a receipt from the phone. When Google's own message says "bought", `settlement.notice` grants the order without a receipt, so nobody acknowledges it: the family has the content, and three days later the money, and then loses the content.
   - `StoreNotice` gets `receipt?: StoreReceipt`. `purchaseNotice` fills it: `{ provider: 'google', productId, purchaseToken }`
   - `notice()` hands it to `paid`, `finish` runs as after a purchase from the phone, and the job `orders` repeats it when it fails
   - **Careful:** in `grant()` a refunded order stays refunded when there **is** a receipt. So Google's message is safe as soon as it brings its receipt. Whoever does T-085 first or second: afterwards only `again` (Apple's `REFUND_REVERSED`) may bring a refunded order back. Test: "bought" after "refunded" changes nothing
3. **`APPLE_APP_ID`.** Production purchases of Apple cannot be checked without it. Today `createAppleStore` throws in the middle of the start. `productionProblems` in `config.ts` should say it together with all the others, when `STORE_PROVIDERS` contains `apple` and `APPLE_STORE_ENVS` contains `production`: *"APPLE_APP_ID is missing: the number of the app in App Store Connect, General, App Information"*.
4. **Two tests that are red on a busy computer** and right on a quiet one: "protects the folder of the embedded database from a second process" (`test/db.test.ts`, 20 seconds are too short) and the second Ctrl+C after 20 ms in `test/build.test.ts` (wait for the line in the log, not for a time). Never skip them.
5. README of the server: one line about step 2, where it says how an order is finished.

## Easy to get wrong
- `finish` may run twice for the same order, from the phone and from the message: Google answers the second time with an error that means "done already"
- `receipt_enc` is sealed. The token of a purchase never stands in a log
- T-111 (alarms) changes `settlement.ts` too. When somebody has it, wait or agree through the journal

## Done when
- [x] A test in which the service of the phone maker is silent once: first answer `busy`, second try with the same challenge works
- [x] A test in which only Google's message arrives: granted, and acknowledged at the pretended Google. When that fails the first time, the job does it
- [x] The production settings without `APPLE_APP_ID` are refused with the sentence, `infra/production.env.example` says so beside the line
- [x] The verify command is green, and both tests of step 4 are green three times in a row while something else uses all processors

## Where it stands
**All five steps work.** Built by 2026-12-29-a, then attacked by somebody else of 2026-12-29-a on 30 December, 05:03 to 07:01 UTC. The verify command is green (428 tests, types clean), 237 tests about purchases, phones and settings also on a real PostgreSQL, and six purchases of `e2e/store.spec.ts` in the browser. `test/db` and `test/build` were green three times in a row with a load of 21 to 24 on 4 processors.

**What only the real Google can show:** that it sends the message "bought" for our products at all. [T-003](T-003-create-the-store-accounts-and-products.md) looks at it with the first real account (step 6); `docs/DEPLOYMENT.md` 3.4 and 5 say how.

**Found by the attack and repaired**, each with a test that is red without the repair:
- The job `orders` delivered an order again that had been refunded between its list and its turn: content and money. `Payment.again` is the only way back for a refunded order now
- A second payment for an order that had arrived already was called `granted` when the phone brought it, so the phone finished it and Google kept the money. The answer is `receiptUsed` now, and `receiptPending` while Google is silent
- A hundred orders that can never be delivered, or never be reported, hid all others behind them for ever, because the job took the same hundred every time. Both lists are shuffled
- A silent Google held the job for ten seconds per order: with a hundred of them longer than its lease of ten minutes, and all other jobs waited behind it. It gets a minute in each run
- One refund that could not be booked hid all others of its store until they were too old to be found. Each stands for itself, the job is red (`Refunds not booked: 1, the log names them.`)
- A production server that sells through Google Play started without `GOOGLE_PUBSUB_AUDIENCE` and `GOOGLE_PUBSUB_ACCOUNT` and refused every message: the purchase whose phone never comes back was lost after all. It does not start any more; staging may do without
- Half of an emoji as purchase token looked like a store that does not answer
- Whoever has to repair it at night found nothing: the log did not say why a receipt waits (`a receipt has to wait`), four sentences of the log had no row in `infra/README.md`, and nobody could see whether Google's messages arrive (`docs/DEPLOYMENT.md` 3.4)

**Tried without finding anything:** message, phone and job at the same moment (30 rounds on PostgreSQL: delivered once, no circle), a family or the payer who leaves at any moment, invented tokens and products, twenty requests with one challenge, tokens in the log.

**Decided, with the reason:**
- The challenge is given back with its old end, so a silent service never makes one live longer. `busy` in every `INTEGRITY_MODE`: `attest` has no "only write it down", and the app goes on with the work challenge anyway
- Google's message is judged with the same questions as a receipt from the phone. Otherwise a late "bought" about money that went back in the meantime would give things away. Not paid yet: nothing happens, Google sends another message when it is
- `finish` looks at the purchase once more after a no, instead of reading the words of Google's error. Phone, message and job may all finish the same purchase, and only the look says whether it is done
- `confirm` asks the store also about an order that has arrived long ago. That costs one question to Google when a phone repeats itself; but the phone finishes whatever we call delivered, and only the store can tell a second payment from the first
- The job takes its hundred by chance and not the oldest first: the oldest are just those that never work
- The receipt of an order whose family has left is not written down again (`keepReceipt`): it names their account at the store
- `environment` travels with the message, so that the purchase of a tester whose phone never came back is not counted as money
- A store that somebody has taken out of `STORE_PROVIDERS` (an emergency switch) does not count as told about a delivery, and `confirm` says `receiptPending` meanwhile. A family that had just paid was told before that the store does not confirm it
- A second payment that Google tells us about is written into the log and answered with 200. A repeated message would change nothing
- `APPLE_APP_ID` is asked for in every environment that checks purchases of the real App Store, not only in production: `createAppleStore` stops everywhere without it

**Known and left as it is:** when the payer's account is deleted in the very second of Google's message, and Google does not take our word in that second, nobody can tell it later, because the receipt is gone. The family gets its money back and the child loses the thing. And a refund and a late "bought" that arrive together may end as delivered; the job `refunds` takes it back within twelve hours.

**Left for others:** Apple's late "bought" still brings a refunded order back ([T-085](T-085-help-families-from-the-console.md), step 8). The job `orders` stays green while Google does not hear about deliveries ([T-111](T-111-hear-about-trouble-before-the-families-do.md), step 3).
