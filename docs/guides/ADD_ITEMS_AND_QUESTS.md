# Add an item, a quest, clothes or an offer

All of these are lists in `packages/content/src`. Copy a line, change it, run `npm run content:check`. The `id` of something that people have already stays for ever, its `name` may change:
[why](README.md#names-may-change-ids-never-do).

| What | File | Watch out |
|---|---|---|
| Treat or helper | `items.ts` | `effect` must be one of the existing types. New kinds of effects are code in `packages/core` (`opus`) |
| Quest for one's own walk, for two or for the family | `quests.ts` | Something people can do in one walk. It waits as long as it takes: never a day or a time limit, neither as a rule nor in the text. The jar of the family only asks for something that never runs out: with a full album there are no new pages |
| Hat, outfit, backpack, lantern | `cosmetics.ts` + `looks/avatar/<id>.json` | Needs a source: `shop`, `level`, `stage`, `event` or `pass`. The app draws every one of them in `apps/mobile/src/stage/keeper`; its picture for the shelves comes from `npm run assets:cosmetics`, look at it in the gallery page `cosmetics` |
| Ribbon, footprints, globe glass | `cosmetics.ts` | Only colours and an effect name that already exists: `KNOWN_EFFECTS` in `apps/mobile/src/ui/icons/cosmetics.ts` lists them |
| Shelf for buttons | `offers.ts` | Buttons are earned only |
| Family store (real money) | `offers.ts`, `section: 'family'` | Only looks, passes that end, or a `shortcut` with a daily limit. Read [ADR 006](../adr/006-honest-money.md). New product ids must also be created at Apple and Google, see [DEPLOYMENT](../DEPLOYMENT.md) |

The checker refuses: random content for money, progress for money, shortcuts without a daily limit, words that push or shame.
