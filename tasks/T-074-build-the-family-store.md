---
id: T-074
title: Build the family store, and say the limit in the money of the family
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021, T-048, T-064, T-223]
files: [apps/mobile/src/features/store/index.ts (new), apps/mobile/src/features/store/FamilyStoreScreen.tsx (new), apps/mobile/src/features/store/OfferCard.tsx (new), apps/mobile/src/features/store/Orders.tsx (new), apps/mobile/src/features/store/store.ts (new), apps/mobile/src/features/store/use-till.ts (new), apps/mobile/src/features/store/Doors.tsx (new), apps/mobile/src/features/store/Open.tsx (new), apps/mobile/src/features/store/Below.tsx (new), apps/mobile/src/features/store/Who.tsx (new), apps/mobile/src/state/use-about.ts (new), apps/mobile/src/state/index.ts, apps/mobile/src/features/safety/Money.tsx, apps/mobile/src/features/index.ts, apps/mobile/src/contracts/services.ts, apps/mobile/src/services/phone/store.ts, apps/mobile/src/services/harness/sandbox-store.ts, apps/mobile/src/state/payments.ts, packages/i18n/src/en/familyStore.ts (new), packages/i18n/src/es/familyStore.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, apps/mobile/test/payments.test.ts, apps/mobile/test/features/store.test.ts (new), e2e/store.spec.ts (new), docs/ENGAGEMENT.md, docs/legal/DATA_MAP.md, tools/test/charter.test.ts, apps/mobile/src/ui/controls/Button.tsx]
verify: npx vitest run --project mobile features/store payments && npm run e2e -- store
parts: [screens/familyStore]
---

## Goal
The only place with real prices. A grown-up finds seven quiet things, reads what each one is and what it is not, sees how much of this month's limit is left, and buys with one clear step or leaves. The store pays for the project, but the game never points here:
no badge, no news, no picture that a child would ask for.

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/ENGAGEMENT.md` E1, E2, E8 to E11. `docs/legal/en/refunds.md` ("What it is", "What it is not"). `docs/legal/RELEASE_CHECKLIST.md` part 7.
- `apps/mobile/src/state/payments.ts` (all of it). `packages/content/src/offers.ts` from "family store (real money)" on. `apps/server/src/services/orders.ts`: `create`, `COUNTS`.
- `apps/mobile/src/services/phone/store.ts`: `prices`. `priceOf` in `apps/mobile/src/services/harness/sandbox-store.ts`.

## What is there already
- `payments.prices(offerIds)` → the price of each offer as the store writes it (*"MX$59.00"*). An offer that is missing there cannot be bought here. `payments.buy(offerId, forPlayerId, reason)` asks for the grown-up **every time** and gives `delivered { order } | cancelled | pending | checking | failed { message }`.
  It rejects with a `NetError`: `purchasesOff`, `monthlyCap`, `offerUnavailable`, `emailUnverified`. `payments.settle()` delivers what was paid and got lost on the way.
- `GET /v1/shop/orders` → the newest 200 `OrderInfo { id, offerId, forPlayerId, price { cents }, status, createdAt }` of the family. What counts for the month: `paid`, `granted`, and `created` for one hour. A month begins at its first midnight UTC.
- `GET /v1/family/players/:id/safety` of any player has `purchases` and `monthlyCapCents` of the family; `PUT` on the same path changes them, a higher limit after 24 hours (T-075, T-067). Default: off, 1000. Ceiling: `BALANCE.limits.monthlyCeilingCents` = 3000.
- Offers: `content.offers.filter((o) => o.section === 'family')`, name and description in the language of the player. `offer.shortcut` ones are only for sale while `content.live.flags.sellShortcuts` is on. `lifetimeCap`, `dailyCap`, `minLevel`.
- **The cents of an offer are US dollars** (`docs/DEPLOYMENT.md`, section 5). The limit is added up in the same cents. A mother in Mexico who chooses "10" and then sees a price of 59 would think that the limit is broken: step 1 repairs that.
- `nav` parameter `{ offer?: OfferId }`. Test controls: `g.pay('approve' | 'decline' | 'cancel' | 'later' | null)`, `g.agreeLater()`, `g.grownUp('yes' | 'no' | 'ask')`; `signUp(game)` in `e2e/support/family.ts`.

## Steps
1. **Money that everybody understands.** `StoreService.prices` returns `Record<OfferId, { text: string; amount: number; currency: string }>` (`displayPrice`, `price` and `currency` of the product; the sandbox: its cents in EUR), `payments.prices` too. New in `payments`:
   `about(cents: number): Promise<string | null>`: what so many of our cents are in the money of this store, from the offers that it knows: middle value of `amount / (offer cents / 100)`, times the wanted cents, rounded to a friendly number (above 100 to whole tens), written with `t.price`. `null` without prices. Tests with pesos, euros and one odd price. No list of exchange rates.
   The rules page asks for it already: `useAbout` in `apps/mobile/src/features/safety/Money.tsx`. Take away the cast there, and look at the question *Up to how much a month?* on the small phone, because it gets one line longer.
2. **`store.ts`**, pure and tested: `spentThisMonth(orders, now)`, `left(cap, spent)`, `kindOf(offer)`: `'pass'` (a grant of type `pass`), `'ride'` (`shortcut`), else `'look'`; `mine(offer, player)`: owned already; `shown(offers, prices, flags)`; `latest(orders)`; `door({ status, role, emailVerified, purchases })` →
   `'account' | 'child' | 'letter' | 'off' | 'open'`.
3. **Off** (the first visit): what the store is in three sentences (*"The whole game is free. Nothing here makes anybody stronger. There is no subscription."*), then *"Up to how much a month?"*: `Stepper` from 1 to 30, starting at 10, and below it *"about MX$197"*. *Switch purchases on* → `PUT { purchases: 'on', monthlyCapCents }`. More than 10 starts after 24 hours: *"From tomorrow,
   {time}. Until then about MX$197."*
4. **Open**: on top one calm line, *"This month: about MX$59 of MX$197"*, touch → `safety`. Then *For whom?* (`PeoplePicker` over `family.members`; looks and rides belong to one person). Then one `OfferCard` per offer: a plain picture (`Icon`, or the picture of the look from T-048), name, description, **what it is not**
   (`familyStore.not.look | pass | ride`), and the button with nothing but the price text of the store. Owned: *"{name} has this already."* No order of importance, no "popular", no old price, no bundle.
5. **Buy**: `payments.buy(offer.id, person, t('familyStore.reason', { name, price }))`. While it runs the card is `busy`, everything else rests. Delivered: `tell` *"It is there. {person} finds it in the wardrobe."* (pass: *"for {days} days with a walk"*, never a date: since T-223 a day at home uses nothing up, `player.passDays` says how many are left; rides: *"in the bag"*). **Cancelled: say nothing at all.** Pending: *"Somebody else has to agree first. It comes by itself."* Checking:
   *"Paid. We are still waiting for the receipt, it comes by itself."* Failed: *"This did not work, and it costs nothing"* only when nothing was paid; otherwise *"Write to us: {email}"*.
6. **What we bought**: name, for whom, date, state in words (`created` older than an hour and `expired` are left out). *Is something missing?* → `settle()`, then load again. `refunded`: *"Money came back."*
7. At the bottom, always: *Purchases and refunds*, *Terms of use* → `legal`; *Switch purchases off* → `PUT { purchases: 'off' }`, at once, without a question and without "are you sure?".
8. The other doors: guest → *"Things that you buy belong to a family account, so that they are still there on a new phone."* → `account { step: 'register' }`; letter not opened; session of a child → *"This works on the phone of a grown-up."* without a single price. No answer from the store: *"The store of this phone is not answering."* and *Try again*.
9. e2e: every door; first switch on; buy for a child and find it on the phone of the child; cancel; later, then agree; declined; limit reached; two purchases within a minute ask twice; shortcuts off and on (`content.live`); refund texts open.

## Easy to get wrong
- Real prices only in this feature. Not in a toast, not in `reason` on a child's phone, never in a text that is read aloud by itself.
- Never compute a price from cents for an offer, always show `text`. `about` is only for limit and sum, and always with the word *about*.
- `monthlyCap` is no failure: *"This would be more than your limit for this month."* and the way to the rules. Do not offer to raise it in the same breath.
- Do not hide the pass or the rides when they are bought already: they can be bought again. But two passes add up to 60 days, say so.
- `offerUnavailable` can mean: bought today already, owned, switched off. Load the page again and say *"Not on sale right now, or already there."*
- The feature is called `store`, not `family-store`: test filters match every file that contains the word.

## Done when
- [x] Release checklist 7.1 to 7.4, 7.6 and 7.7 can be ticked with the pretend store.
- [x] A test proves that no screen without `grownUp: true` contains a price: search the drawn text of `shop`, `wardrobe`, `family` for the price texts of the store. Its name stands in the row E9 of `docs/ENGAGEMENT.md` instead of `T-074`.
- [x] Limit and sum are in the currency of the store in both languages.
- [x] `npm run check` is green. The whole is for the lead. Run in parts on 30 December 2026: types of all packages, all unit tests (3811), biome on the files of this task, `node tools/tasks.mjs check`. Not run: `npm run check` in one piece, the lint of the whole repository, the recipes.

## Where it stands
**Built and played in the browser** (19 tests in `e2e/store.spec.ts`, both languages, phone, small phone and tablet). `payments.about` and prices with their number are in `state/payments.ts`; `useAbout` (`state/use-about.ts`) is used by the store and by `features/safety/Money.tsx`. The screen: `store.ts` = all counting,
`use-till.ts` = server and store of the phone, `Doors.tsx` = guest, letter, child, purchases off, `Open.tsx` = the shelves and the purchase, `OfferCard.tsx`, `Orders.tsx`, `Below.tsx`, `Who.tsx`. Words: `familyStore.ts` in both languages.

The note of T-167 is done: a payment that our server has closed at Google first is delivered all the same, and holds up nobody behind it (two tests in `payments.test.ts`).

**The part 7 of the release checklist, with the pretend store:** 7.1 to 7.4 and 7.6 are played in the browser; that more than 30 is refused stands in the tests of `packages/core` and the server. 7.7 is proven link by link, never in one piece: the console saves → the server calls every open line (`live-line/processes.test.ts`)
→ the phone loads the new list (`hear.test.ts`) → the pack is gone from the open page (`store.spec.ts`, where the test turns the switch in the app itself).

**Missing:**
- The Rainy-Day Pack was never bought in the browser: the server of the tests sells no shortcuts, so only *Not on sale right now* is played there. Its delivery is tested on the server.
- No real store of Apple or Google was asked yet, and nobody has seen the page on a real phone.

**Looked at by 2026-12-30-a (second pair of eyes):** played as four people in `store.spec.ts` (a tired mother, a child of nine, a father with pesos, a grandfather) and attacked the money. Changed:
- An order that waits for a bank, for cash or for somebody else disappeared from the list after an hour, and the price could be touched again: paid twice. `payments.onItsWay()` remembers it on the phone for three days, the list shows it, and a second touch asks first (*I will wait*).
- What was paid and waits for its receipt still had a price button. It has none any more.
- An open order counted against itself in the limit, and the limit used the clock and the orders of the moment when the page was drawn: wrong after midnight at the end of a month, and when the other grown-up had changed something. `fits` and `booksNow`.
- After *Not now* the list could show an order that was just being given back. A purchase that failed before the sheet of the store was open is given back, too.
- Every refusal says *Nothing was paid*; after a failure of the store it says what happens if money was taken all the same.
- An offer that was switched off while *For whom?* was open vanished without a word. Now a note says it.
- Whoever is alone in the family no longer sees *For whom?* open and close by itself. The price button says to the ear what is bought, for whom and for how much.
- Two tests in `tools/test/charter.test.ts`: one door leads to the store, and no other screen touches prices or payments.
- On a phone lower than 600 points the purse on the first page is gone, so that *From tomorrow ...* stands above the button.

**To know:** when the store of the phone fails after its sheet was open, the order counts for the limit for up to an hour, because money may be on its way. Nobody else's phone knows what one phone has noted as waiting.
The door to App Store and Google Play itself has its test since 05:06 UTC: `apps/mobile/test/phone-store.test.ts` plays it with a pretended library.
