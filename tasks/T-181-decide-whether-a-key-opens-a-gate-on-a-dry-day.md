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
**PAUSED since 30 December, 17:11 UTC: the owner goes on on Saturday, 2 January 2027.** Nobody works here now. Everything is on GitHub, and `npm run check` is green with it (17:29 UTC).

**Finished except for one look at one run.** The second look was at its last step: the Spanish sentence of the bag got one line shorter for the largest letters, and a test in `e2e/bag.spec.ts` holds it. That test was playing when the pause came. **The very next step:** `npm run look -- --answer web-bag-myaer39n`. When `bag` is green there, say `done`; otherwise repair that sentence.

**Finished: way 1, a Lantern Key is never sold** (30 December 2026). The owner was asked and has not answered yet; without an answer the way counts that keeps the charter as it stands. The price stays at 1.99 and no sixth ride was added: both are for the owner, and one line in `offers.ts` changes them. The [journal](../docs/journal/2026-12-29-a.md) (*Decided, and why*) says which line, and which tests then name every text that says something else.

**What is there**
- The Rainy-Day Pack holds five Cloud Rides. The shelf, the console, both legal texts, both store listings, `COMPLIANCE.md` (4.5 and L11), `DEPLOYMENT.md`, the guide for new offers, the game design (13, 14 and 16) and the charter say so, and `tools/test/promises.test.ts` compares them with what is in the pack: the things, their number and the price
- **The content check refuses a key for money** (`validate.ts`), in what is shipped and in what somebody types into the console. It asks what a thing does and not what it calls itself. Tried with a real server: the pack with keys, an offer of its own for keys and a Memory Lantern for money are all refused, each with its reason
- **What is sold for a day at home works at home**, with 0 m on the counter. Before the lantern is awake the bag says "First we wake the lantern. We can stay at home."; when the globe sleeps (quiet hours, a full day, the moon in front of the sun) it says good night in the same words and sends nobody there (`features/bag/use.ts`)
- **The visitor that the child has picked has the first word on the globe** for as long as the keeper is within reach of it (45 m, `visitorOf` in `features/globe/around.ts`). Of two of them it is the one who came last, and whom somebody had touched on the map before is forgotten (`GlobeScreen.tsx`, done by T-281). Nobody has to say hello: further on the others have their turn

**Measured**, always with the same content, globe 2 of the middle family, a free one frees it on day 48:

| `npm run simulate` | Pass and rides | Only rides | Rides, rain every other week | Stronger after 30 days |
|---|---|---|---|---|
| Five rides and two keys (`989a324`) | day 38 | day 41 | day 49 | 1.4 % |
| Five rides, no key | day 48 | day 46 | not in 60 days, like the free one | 0.5 % |
| The same, and nobody uses the key of a family quest on a dry day (`edc267d`) | day 49 | day 51 | not in 60 days, like the free one | 0.3 % |

Section 16 keeps the numbers of `edc267d` and says so. T-106 has given the wild ones other numbers since, so chance is shuffled anew, and all targets are met again (16:12 UTC).

**Why like this**
- *The model families keep a key for the rain, whoever they are* (`shortcuts()` in `model-outing.ts`). Those who pay used one on dry days as well, because it was bought; now it is a gift, and a comparison may only contain what money buys
- *Not every family quest gives a key*, as *Ways* above says. One of eight does, `family-ten-hellos`, the first one of the round: a free family has one in its first weeks and the next one after about two months. When families in rainy places wait too long, one more key in a quest is the fair way, for everybody alike
- *The limit for keys in the bag of a guest stays* (`guestLimits.shortcutsEach`): nobody checked that phone, and a key still saves a walk

**The fresh eyes** (16:00 to 17:15 UTC) bought the pack in the real app for a child and used it on the sofa, with every size of letters, big buttons, the left hand, reading aloud and everything touched twice, closed the phone right after the pick, and looked at all pictures in both languages on small, phone and tablet. They repaired three things, each with a test that is red without it: the second of two visitors was passed over when the first one stood closer; at night the bag promised a walk that the globe refused; a key with the kind of a treat went through the content check. The switch has the name of the console now in `RELEASE_CHECKLIST.md` (7.7) and `COMPLIANCE.md` (G9).

**Not in here**
- A visitor that cannot be greeted any more today holds the panel on a walk outside, like everybody whose hello was refused. Found while playing, older than this task, and T-038 has those files open: it stands there under *Seen from outside*, with lines that were tried
- *No lasting browser test buys the pack*, because their server does not sell it, as in the real world. The purchase itself is held by the tests of the server (`apps/server/test/shop/`). Whoever switches the sale on for the first release starts the server of `e2e/support/stand.mjs` with the switch on as well (`live.save` with `flags.sellShortcuts: true` after `buildApp`) and adds the purchase to `e2e/store.spec.ts`
- Nobody has seen the bag and the globe of these changes on a real phone, and somebody who speaks Spanish every day has to read the changed sentences (list: journal, *Not finished, and why*)
