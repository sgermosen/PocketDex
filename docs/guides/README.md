# Guides

Step-by-step recipes. Each one ends with a command that says "right" or "wrong", so a small model or a first-time contributor can follow them.

| I want to | Guide | Tier |
|---|---|---|
| add or change a creature | [ADD_A_CREATURE.md](ADD_A_CREATURE.md) | `haiku` |
| add a new globe (world) with 12 stages | [ADD_A_GLOBE.md](ADD_A_GLOBE.md) | `sonnet`, in ten `haiku` pieces |
| add a festival | [ADD_A_FESTIVAL.md](ADD_A_FESTIVAL.md) | `haiku` |
| add an item, a quest, clothes or an offer | [ADD_ITEMS_AND_QUESTS.md](ADD_ITEMS_AND_QUESTS.md) | `local` for quests and shelves, `haiku` for whatever needs a drawing |
| translate | [TRANSLATE.md](TRANSLATE.md) | `local` |
| build a screen of the app | [ADD_A_SCREEN.md](ADD_A_SCREEN.md) | `sonnet` |

## Names may change, ids never do

A save, a trade, a receipt and a picture know a friend, an item, a look, an offer, a quest, a festival and a globe by its `id` and by nothing else. A child whose friend has another id after an update can neither
feed it nor see it. So as soon as a version has left the house, its ids stay for ever, and a globe keeps its stages: as many as they are, in their order. If a name turns out to be taken, change the `name`. The `id` is never
shown to anybody.

`npm run content:check` compares with [`packages/content/released-ids.json`](../../packages/content/released-ids.json) and refuses whatever is gone. The list is empty until the first version is out. Whoever sends out a
version writes its ids down first: `npm run content:check -- --freeze`.

Can your session start many agents at once? [LEAD_A_TEAM.md](LEAD_A_TEAM.md) says how one of them leads and the others build.
