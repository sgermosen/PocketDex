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
- `realm.theme.floor`: what the ground of the walk is made of, in one line: `floor: { pattern: 'quilt', colours: ['#e8ae78', '#a9b891', '#cb8d86', '#dfc296'] }`.
  It is the largest thing in the picture, so it says first which globe this is.
  Phones without the 3D picture draw the same line flat (`packages/globe/src/models/flat.ts`): only a new pattern needs a few lines there, too. Look at it: `npm run e2e -- flat-globe -g "eight grounds"`.

  | `pattern` | What it looks like | A step on it | Colours |
  |---|---|---|---|
  | `quilt` | soft patches of 16 m with sewn seams, pictures on some of them | deep and soft | 4, no neighbours are ever the same |
  | `mown` | up and down with the mower | grass | 2 |
  | `sand` | waves, and what the last one has left behind | a small puddle | sand, darker sand, wet sand |
  | `check` | a tablecloth | crumbs | none, one or both threads: light, middle, full |
  | `tent` | straight, equally wide stripes | a path | 2 |
  | `boards` | floor boards of 36 m | wood | 4 |
  | `drifts` | long soft waves of snow | snow | snow, shadow, crest |
  | `page` | a page of an exercise book. Its lines and its margin get their colours by themselves | wood, quieter | 1 |

  It is a blanket and no wallpaper: take soft colours that belong together and differ in **lightness**, so that they can be told apart in the sun and
  without colours. Way, streets, houses and trees find a shade that stands out by themselves (`paletteOf`), and `look.test.ts` says when they cannot. On a ground as light as
  snow the way becomes honey instead of cream. A globe for which none of these fits needs a new pattern: a pure function in
  `packages/globe/src/models/pattern.ts`, its name in `GROUND_PATTERNS` (`content-types.ts`), and how a foot sounds on it (`STEPS` in
  `apps/mobile/src/services/shared/walk-sound.ts`, without it the app does not compile). Tests check the rest by themselves.
- `realm.theme.particles`: what falls or floats in the air is heard as well. With `rain` and `snow` it is that, under `stars` crickets sing all day, and with everything else
  there are birds by day and crickets in the evening (`soundAround` in the same file).
- `realm.props`: the things of this globe, in the streets **and in the little world under its glass**, which is built from this list without a line of code
  (`stage/globe/miniature.ts`). Somebody who looks for one second must know which globe it is, so give every place at least one thing:

  | `on` | In the streets | Under the glass |
  |---|---|---|
  | `edge` | far away, at the edge | the first one is **the landmark**: large, in the middle at the back. A second one gets one of the best places, too |
  | `green` | in parks and gardens | the most frequent one is its tree. **The rarest one gets a place where nothing hides it**: a carousel says "fair", a bush does not |
  | `pavement` | along the streets | next to the path, the tallest one of them |
  | `water` | on lakes and rivers | on the pond. A globe with a lot of water gets a larger pond with two of them |
  | `roof` | on houses | on the roof of the house |

  A thing that is wider than its place becomes smaller by itself. Until its model is on the phone, clay in the colours of the globe stands there.
- `realm.stages`: 12, in the rhythm easy, easy, a bit harder, easy again. The fourth, the eighth and the last are special. Every stage needs a walking goal somewhere
  close to it: 2 km at most at one gate, 8 km at most for all twelve together. Goals wait: a family may take as many outings as it likes.
- A stage that asks for new pages stands late, when almost everybody of the globe has been met and only Glow-Ups are left: ask for 4 or fewer, from
  the sixth globe on for 2, and give it a second goal that every walk brings closer, like three to help.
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
npm run simulate -- --globe=<globe>     # only yours, in seconds: outings per stage, Cheer-Offs won at the first try, most tries
npm run simulate                        # the judge, about a minute: all habits, all globes, every target must stay green
npm run assets && npm run dev           # then walk through it in the harness
npx vitest run --project mobile stage/miniature   # nothing in the little world touches the glass, the path or something else
E2E_GLOBES=<globe> npm run e2e -- stage -g "little world"   # pictures of it from outside in .shots/stage: is it clear in one second what it is about?
```

Read the table of your globe from top to bottom. A stage that takes more than three outings, or a Cheer-Off that needs more than five tries, is a wall:
make it smaller. All twelve stages together take 9 to 14 outings.

A pack with the same name is built automatically and downloads while the family is at the last stage of the globe before.
