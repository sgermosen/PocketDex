# Add a globe

A globe is one file with 40 creatures, 12 stages and a look, plus models, one piece of music and translations. It appears in the saga by itself as soon as it is
listed. Reference: [`realms/cozy-hollow.ts`](../../packages/content/src/realms/cozy-hollow.ts).

## 1. One page of idea

Fill this in first and let somebody read it. Section 6 of the [story bible](../STORY_BIBLE.md#6-the-eight-globes) shows eight examples.

| | |
|---|---|
| Place | One ordinary place turned inside out |
| Moments | 15 or more family moments that belong there |
| Elements | Four |
| Rule | One of `RealmRuleId`, or `none` |
| New ribbon | At most one |
| Guardian and legend | Name, moment, body |
| What does Count Hurry spoil here? | One sentence |

## 2. The file

`packages/content/src/realms/<globe>.ts` exports `species` and `realm`.

- `inRealm('<globe>', firstNumber, [...])`: 7 families of three, 6 families of two, 5 singles, 1 guardian, 1 legend = 40. The next free album number is printed by
  `npm run content:check`.
- About 10 creatures per element, about 5 per mood; half the creatures at home in ring 0, the rest further out.
- `realm.theme`: colours of sky, ground, path, water; particles; music id.
- `realm.stages`: 12, in the rhythm easy, easy, a bit harder, easy again. The fourth, the eighth and the last are special. Every stage needs a walking goal somewhere
  close to it: 3 km at most for a guardian, less before. Goals wait: a family may take as many outings as it likes.
- Story: at most 6 bubbles per scene, at most 140 characters each.
- `unlockAfter`: the globe before it.

Add it to `realmModules` in [`realms/index.ts`](../../packages/content/src/realms/index.ts).

## 3. Models, music, texts

| What | Where | Tier |
|---|---|---|
| 40 creatures | `looks/creatures/*.json`, see [ADD_A_CREATURE](ADD_A_CREATURE.md) | `haiku`, ten at a time |
| 8 to 12 props (trees, houses, lamps of that world) | `looks/props/*.json` | `haiku` |
| Music `<globe>` in four layers | `packages/sound-factory/src/music/` | `sonnet` |
| Names and texts in other languages | `packages/content/src/<language>/`, see [TRANSLATE](TRANSLATE.md) | `local` |

## 4. Prove it

```bash
npm run content:check
npm run simulate -- --globe <globe>     # only this globe, stage by stage: how long it takes and where children get stuck
npm run simulate                        # all habits, all globes: every target must stay green
npm run assets && npm run dev           # then walk through it in the harness
```

A pack with the same name is built automatically and downloads while the family is at the last stage of the globe before.
