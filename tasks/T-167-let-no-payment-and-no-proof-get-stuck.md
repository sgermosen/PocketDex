---
id: T-167
title: Let no payment and no proof of a phone get stuck when a store does not answer
phase: 2
tier: sonnet
size: M
area: server
status: taken
since: 2026-12-30 03:50
by: 2026-12-29-a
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
**Built by 2026-12-29-a, attacked by somebody else of 2026-12-29-a since 05:03 UTC. Missing: the last tests of the attack.**

**Found by the attack and repaired** (each with a test that was red before):
- The job `orders` delivered an order again that had been refunded between its list and its turn: content and money. `Payment.again` is the only way back for a refunded order now, and `notice()` sets it for messages without a receipt, which only Apple sends. T-085 narrows that to `REFUND_REVERSED`
- 120 deliveries that can never be reported hid the one behind them for ever, because the job took the same hundred every time. Both lists are shuffled now
- A silent Google held the job for ten seconds per order, a hundred orders longer than its lease of ten minutes, and all other jobs behind it. It gives up after a minute and goes on five minutes later with others
- One refund that could not be booked hid all others of its store, twice a day until they were too old to be found. Each stands for itself now, the job is red and the log names the order
- A second payment for an order that is delivered already was called `granted` when the phone brought it, so the phone finished it and Google kept the money. `confirm` asks the store about every receipt now and answers `receiptUsed`
- Half of an emoji as purchase token looked like a store that does not answer, in the log and for the phone
- A production server with Google Play but without `GOOGLE_PUBSUB_AUDIENCE` or `GOOGLE_PUBSUB_ACCOUNT` started without a word and refused every message of Google: the purchase whose phone never comes back was lost after all. It does not start any more, like without `APPLE_APP_ID`. Staging may do without
- A receipt that had to wait for a store left its reason only in the database. The log says it now (`a receipt has to wait`), and `infra/README.md` has a row for each sentence of this task that somebody may search for at night, with what to do and how much time there is

**What the builder wrote:**
- **Steps 1, 2, 3 and 5** work. 04:50 UTC: `adapters shop config accounts/login` 416 tests green in memory, `shop accounts/login config test/db.test` 117 green on a real PostgreSQL. `npm run typecheck` at 04:58: everything is fine except for `e2e/place-globe.spec.ts`, on which T-071 is working at this moment
- **Step 4**: `test/db` and `test/build` were green three times in a row at 04:29 UTC, while the others kept all processors busy (load 14 to 20 on 4 processors). On one processor that eight other programs wanted as well, the old test of the database gave up after 20 seconds and the new one passed after 21.
  The one with Ctrl+C passed three times there (24 to 37 seconds); its old version passed, too, so nobody has seen again why it was red. The second signal now follows the line in the log within 20 ms, the server deals with it after 115 ms at most, and it has a second for that. Both tests may take three minutes
- **Broken on purpose**, 17 places one after the other in a copy, and at least one test turned red each time: receipt and environment of the message, the receipt of somebody who has left, the second payment, one broken order, the red job, the silent store, the refunded order, the store that is switched off (three places), the second look of `finish`, the questions to Google's message, the challenge that comes back, its end, that it is used up before the call, `APPLE_APP_ID`

**Next:** attack it. Look at first: a purchase whose message, phone and job arrive at the same moment on a real PostgreSQL; a family that leaves while Google's message is on its way; what an operator reads when the job `orders` is red.

**What only the real Google can show:** that it sends the message "bought" for our products at all. That needs the choice "Subscriptions, voided purchases, and all one-time products" in the Play Console (`docs/DEPLOYMENT.md` 3.4, step 6), and nobody has tried it with a real account yet.

**Decided, with the reason:**
- The challenge is given back with its old end, so a silent service never makes one live longer. `busy` in every `INTEGRITY_MODE`: `attest` has no "only write it down", and the app goes on with the work challenge anyway
- Google's message is judged with the same questions as a receipt from the phone. Otherwise a late "bought" about money that went back in the meantime would give things away. Not paid yet: nothing happens, Google sends another message when it is
- `finish` looks at the purchase once more after a no, instead of reading the words of Google's error. Phone, message and job may all finish the same purchase, and only the look says whether it is done
- The receipt of an order whose family has left is not written down again (`keepReceipt`): it names their account at the store
- `environment` travels with the message, so that the purchase of a tester whose phone never came back is not counted as money
- `repair()` takes every order for itself and `findRefunds()` every store. One that is broken would otherwise cost all the others behind it their three days. The job still ends red, and the log names the order
- A store that somebody has taken out of `STORE_PROVIDERS` (an emergency switch) does not count as told about a delivery. Before, `finish()` wrote down that everything was done, and Google would have paid the money back. And `confirm` in `orders.ts` says `receiptPending` meanwhile, no longer `receiptRefused`: a family that had just paid was told that the store does not confirm it
- A second payment for an order that is paid already is written into the log and answered with 200. Nobody finishes it, so Google gives that money back. A repeated message would change nothing
- `APPLE_APP_ID` is asked for in every environment that checks purchases of the real App Store, not only in production: `createAppleStore` stops everywhere without it
- The app ended in an error when the server was faster at Google than the phone (`deliver()` in `apps/mobile/src/state/payments.ts`). That gets more frequent now. [T-074](T-074-build-the-family-store.md) has repaired it, with two tests
