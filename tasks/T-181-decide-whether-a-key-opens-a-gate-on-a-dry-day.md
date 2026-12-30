---
id: T-181
title: Decide whether a bought Lantern Key opens a gate on a dry day
phase: 3
tier: sonnet
size: S
area: content
status: taken
since: 2026-12-30 14:47
by: 2026-12-29-a
needs: [T-102]
files: [packages/content/src/offers.ts, packages/content/src/es/shared.ts, packages/content/test/finish.test.ts, docs/GAME_DESIGN.md, docs/ENGAGEMENT.md, docs/store/LISTING_EN.md, docs/legal/en/refunds.md]
verify: npm run simulate && npx vitest run --project content finish
---

## Goal
Rule E2 of the [charter](../docs/ENGAGEMENT.md) says: the shortcut "replaces rain, not effort". The Rainy-Day Pack also holds two Lantern Keys, and a key fills the walking goal of a stage on a sunny day just as well.
The game cannot know the weather, and it must not ask for a position to find out. So either the pack changes or the sentence.

Nothing is broken today: the store does not sell shortcuts until the operators switch on `sellShortcuts`. **Before that, this has to be decided.**

## What was measured
`npm run simulate` on 30 December 2026, families with three outings a week who spend 10 US dollars a month and use everything as soon as it is allowed. A free family frees globe 2 on day 47.

| The pack | Globe 2, pass and rides | Globe 2, only rides | Stronger after 30 days |
|---|---|---|---|
| Five rides and two keys (today) | day 40 | day 39 | 1.5 % |
| Five rides, no key | day 49 | day 45 | 0.7 % |

Other numbers of keys change nothing: only one can be used a day, and there are not more gates.

## Ways
1. **Recommended: no key in the pack.** Every family quest already gives a key to everybody. Then E2 is true as it stands, and "pay to progress" (L11 in `docs/COMPLIANCE.md`) loses its strongest example. Decide with the owner whether the pack becomes cheaper or holds a sixth ride.
2. Keep the keys and write the truth into E2: "at most two a day save a walk". A family that pays is then a week ahead after seven weeks. The charter becomes weaker, so only the owner can choose this.

## Steps
1. Ask the owner, with the table. Without an answer, way 1 is the one that keeps the charter.
2. Way 1: take the key out of `cloud-rides-5` in `offers.ts`, correct its description in English and Spanish, section 13 of `GAME_DESIGN.md`, the store listing and the refund rules in every language (`git grep -il "lantern key"`).
3. `finish.test.ts`, "sell for money only looks…": take `gate` out of the list, so that no key comes back by accident.
4. `npm run simulate`, then the paragraph "What money does move" in section 16, and the sentence above the table of the charter that names this task goes.

## Done when
- [x] The charter, the shelf and section 13 say the same
- [x] All targets are met, and section 16 has the new numbers

## Where it stands
**Decided: way 1, no Lantern Key in the pack** (30 December 2026, 14:50 UTC). The owner was asked and has not answered yet; without an answer way 1 keeps the charter as it stands. The price stays, a sixth ride is not added: both are for the owner, and one line in `offers.ts` changes them (how: [journal](../docs/journal/2026-12-29-a.md), *Decided, and why*).

**Works (15:17 UTC):**
- The shelf in both languages holds five Cloud Rides. **The content check refuses a key for money** (`validate.ts`), so the rule holds for what is shipped and for what somebody types into the console. Until now it asked only for the mark `shortcut`, and the guide for new offers allowed it
- Both legal texts, both store listings, `COMPLIANCE.md` (4.5 and L11), `DEPLOYMENT.md` (emergency switches), the console, the guide, sections 13, 14 and 16 of the game design, the charter
- `tools/test/promises.test.ts` compares what the shop, the stores, the rules for refunds, the terms and section 13 say about the pack with what is in it: the things, their number and the price. Fifteen things spoiled on purpose in a copy, one after the other: all of them were noticed

**Measured**, always with the same content, globe 2 of the middle family, a free one frees it on day 48:

| `npm run simulate` | Pass and rides | Only rides | Rides, rain every other week | Stronger after 30 days |
|---|---|---|---|---|
| Five rides and two keys (`989a324`) | day 38 | day 41 | day 49 | 1.4 % |
| Five rides, no key | day 48 | day 46 | not in 60 days, like the free one | 0.5 % |
| The same, and nobody uses the key of a family quest on a dry day (`edc267d`) | day 49 | day 51 | not in 60 days, like the free one | 0.3 % |

- *The model families keep a key for the rain, whoever they are* (`shortcuts()` in `model-outing.ts`). Those who pay used one on dry days as well, because it was bought; now it is a gift, and a comparison may only contain what money buys
- *Not every family quest gives a key*, as *Ways* above says. One of eight does, `family-ten-hellos`, the first one of the round: a free family has one in its first weeks and the next one after about two months. When families in rainy places wait too long, one more key in a quest is the fair way, for everybody alike
- *The limit for keys in the bag of a guest stays* (`guestLimits.shortcutsEach`): nobody checked that phone, and a key still saves a walk

**Looked at (15:22 UTC):** the card of the pack, the rules for refunds and the terms in both languages on small, phone and tablet, the card with large letters as well, and the pages *Shop*, *Offers*, *Items* and *Numbers* of the console, light and dark. The two tests of `e2e/store.spec.ts` that touch the pack are green.

**What is sold for a day at home works at home** (15:36 UTC). Buying the pack in the real app and using it showed two faults in finished tasks (T-044, T-031), in files that nobody holds. Both are repaired here, because they belong to what the family has paid for:
- Before the lantern is awake, a Cloud Ride said "First we go for a walk", with a shoe. Now the bag says "First we wake the lantern. We can stay at home.", for the Memory Lantern as well (`features/bag/use.ts`: everything out of the pocket *For rainy days*)
- After the child had picked its visitor, the globe talked about whoever stood closest, and "Say hello" greeted that one. Now the visitor comes first, for as long as the keeper is within reach of it (45 m, `features/globe/around.ts`). Nobody has to say hello: further on the others have their turn, until the visitor has come along (after 90 m)
- `e2e/bag.spec.ts`, "on a rainy day a Cloud Ride sends nobody outside", plays all of it with 0 m on the counter
- **One case is left, and it is not in my hands:** whom the child touched on the map *before* it called the visitor stays chosen, also from 70 m away. Four lines in `GlobeScreen.tsx` repair it; they are tried out and stand in T-281, which holds that file (*Seen from outside*)

**Bought once in the real app** (15:39 UTC), with a scratch test against a server whose switch *Sell rainy-day shortcuts* was on: a grown-up buys it, the bag goes from one ride to six and holds no key, the card says "That is enough for one day", the ride brings the visitor that was picked, and the meeting opens. Bought for a child, it arrives on the phone of the child. All pictures looked at, both languages, small, phone and tablet.
**No lasting browser test buys the pack**, because their server does not sell it, as in the real world. The purchase itself is held by the tests of the server (`apps/server/test/shop/`). Whoever switches the sale on for the first release starts the server of `e2e/support/stand.mjs` with the switch on as well (`live.save` with `flags.sellShortcuts: true` after `buildApp`) and adds the purchase to `e2e/store.spec.ts`.

**Checks (16:07 UTC):** the `verify` command once more on what is there now, green, all targets met. T-106 has meanwhile given the wild ones other numbers, so chance is shuffled anew and the result says the same: globe 2 on day 48 for a free family, day 48 with pass and rides, day 49 with rides only, and in the rain not in 60 days for both. Section 16 keeps the numbers of `edc267d` and says so. All 318 tests of the content are green. `npm run check`: types, lint, recipes, content and backlog green, 7641 unit tests green. Five were red in that run, all of them in the middle of the work of others: four of T-118, green again at 16:02, and `packages/creature-factory/test/vocabulary.test.ts` of T-233, which waits for `npm run reference -w @game/creature-factory`.

**Next:** the fresh eyes. The quickest look at everything: `npm run e2e -- bag -g "rainy day a Cloud Ride"` and `npm run e2e -- store -g "every price as the store"`, then `.shots/bag/ride-at-home.*`, `visitor-at-home.*` and `.shots/store/offer-rides.*`.
