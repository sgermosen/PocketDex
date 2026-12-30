# Add an item, a quest, clothes or an offer

All of these are lists in `packages/content/src`. Copy a line, change it, and write the same `id` in Spanish into `es/shared.ts`: a Spanish joke, not a translated one. Then [check it](#check). The `id` of something that people have already stays for ever, its `name` may change:
[why](README.md#names-may-change-ids-never-do).

| What | File | Watch out |
|---|---|---|
| Treat or helper | `items.ts` + a drawing with the same id in `apps/mobile/src/ui/icons` (a treat: copy `warm-milk` in `treats.ts`) | `effect` must be one of the existing types. New kinds of effects are code in `packages/core` (`opus`) |
| Quest for one's own walk, for two or for the family | `quests.ts` | Something people can do in one walk. It waits as long as it takes: never a day or a time limit, neither as a rule nor in the text. [What it can count](#what-a-quest-can-count). The jar of the family only asks for something that never runs out: with a full album there are no new pages |
| Hat, outfit, backpack, lantern | `cosmetics.ts` + a drawing with the same id in `apps/mobile/src/stage/keeper`: `HATS` in `hats.ts`, `CUTS` in `clothes.ts`, `PACKS` or `LANTERNS` in `things.ts` | Needs a source: `shop`, `level`, `stage`, `event` or `pass`. For `shop` also a price in buttons in `WARDROBE_PRICES` of `offers.ts`. Then `npm run assets:cosmetics` and open `build/assets/cosmetics/<id>.webp`: would a child of five say what it is? |
| Ribbon, footprints, globe glass | `cosmetics.ts` | Only colours and an effect name that already exists: `KNOWN_EFFECTS` in `apps/mobile/src/ui/icons/cosmetics.ts` lists them |
| Shelf for buttons | `offers.ts` | Buttons are earned only |
| Family store (real money) | `offers.ts`, `section: 'family'` | Only looks, passes that end, or a `shortcut` with a daily limit. A shortcut replaces the rain: a Cloud Ride, never a Lantern Key, because that opens a gate on a dry day as well. Read [ADR 006](../adr/006-honest-money.md). New product ids must also be created at Apple and Google, see [DEPLOYMENT](../DEPLOYMENT.md) |

## What a quest can count

`walk` (metres), `purify` (also of one `element`, `mood`, `rarity` or `ring`), `softspot`, `ribbon` (also of one `seal`), `feeling`, `well`, `feed`, `hearts`, `levelup`, `hatch`, `together`; for one's own walk also `discover`, `glowup` and `match`, which run out one day.
`together` counts everything that two people do: handshake, talk, duet ribbon, Cheer-Off, Glow-Up. The rows `together` in `quests.ts` show how to say that.

The text names what is really counted, the story goes into the title. Nothing fits? Take the nearest one and say what it counts, or write down what is missing: `npm run tasks -- new`. A new kind is code in `packages/core` (`opus`).

## Check

```bash
npm run content:check                                       # links, lengths, words, fairness, the Spanish text
npx vitest run --project content --project mobile           # the drawing, the bag, the shelves
```

The first one refuses random content for money, progress for money, keys for money, shortcuts without a daily limit, words that push or shame. **Only the second one notices a drawing that is missing.**
