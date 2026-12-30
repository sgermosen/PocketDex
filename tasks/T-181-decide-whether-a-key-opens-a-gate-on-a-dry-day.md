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
- [ ] The charter, the shelf and section 13 say the same
- [ ] All targets are met, and section 16 has the new numbers

## Where it stands
**Decided: way 1, no Lantern Key in the pack** (30 December 2026, 14:50 UTC). The owner was asked and has not answered yet; without an answer way 1 keeps the charter as it stands. The price stays, a sixth ride is not added: both are for the owner, and one line in `offers.ts` changes them.

- Done (15:01 UTC): the shelf in both languages, the console refuses a key for money (`live-gifts.ts`), both legal texts, both store listings, `COMPLIANCE.md`, `DEPLOYMENT.md`, sections 13 and 14 of the game design, the charter, the journal. `promises.test.ts` compares every text about the pack with what is in it
- Running: `npm run simulate` with the new pack and the model families as they were
- Next: the model families keep a key for the rain, whoever they are (`shortcuts()` in `model-outing.ts`: until now those who pay used one on dry days as well, because it was bought); then the second run, section 16, pictures of the pack in the store

**True and not as written above:** not every family quest gives a key. One of eight does, `family-ten-hellos`, the first one of the round. So a free family has one in its first weeks and the next one after about two months.
