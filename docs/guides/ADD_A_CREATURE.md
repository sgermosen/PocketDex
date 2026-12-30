# Add a creature

A Brumigo is **one block of data and one toy recipe**. No code.

## 1. Find the moment (the part that matters)

Read [STORY_BIBLE.md section 4](../STORY_BIBLE.md#4-how-to-write-a-brumigo). Write one sentence about a small thing that happens in families. Test it:
a child smiles, a tired grown-up feels seen, **and** nobody gets hurt when a child copies it.

**Is it there already?** The checker finds equal words, not equal ideas. Search the album with three words of your moment, for example `grep -rniE 'biscuit|crumb|last' packages/content/src/realms packages/content/src/festivals`. Is the moment or the joke there? Choose another one.

Then search the web for the name you want, in English and in Spanish: no existing character, toy, game or brand. A comment beside the pun says on which day.

## 2. Write the block

**Where is room?** The eight globes have 40 each and the twelve festivals four each: they are full. Somebody new comes with [a new globe](ADD_A_GLOBE.md) (numbers from 369) or [a new festival](ADD_A_FESTIVAL.md). Otherwise you change somebody who is there: the id and the number stay.

Open the file of the globe, `packages/content/src/realms/<globe>.ts`, or of the festival. Copy the builder that fits:

| Builder | Use for |
|---|---|
| `family(traits, [form, form])` | One Glow-Up |
| `family(traits, [form, form, form])` | Two Glow-Ups |
| `single(traits, form)` | No Glow-Up |
| `guardian(...)`, `legend(...)` | One of each per globe |

```ts
...single({ element: 'dream', mood: 'sleepy', seal: 'circle', treat: 'mint-leaf', ring: 0, build: 'zippy' }, {
  id: 'yawnder', name: 'Yawnder', tint: ['#86d3c6', '#7d86d8'], rarity: 'common',
  moment: 'Born from one yawn that travelled around the whole table.',
  mischief: 'Jumps from face to face. You are doing it now, are you not?',
  gift: 'Tells you kindly that it is bedtime.',
  wish: ['frost', 'With a cold nose you cannot yawn. Or can you?'],
  askTogether: 'Can you yawn without making me yawn?',
  trick: ['grow', 'Wide Yawn'],
}),
```

| Field | Values |
|---|---|
| `element` | cozy, splash, bloom, breeze, pebble, frost, zap, tune, sweet, dream, shine, play |
| `mood` (decides the mini game) | grumpy, gloomy, shy, scared, silly, jumpy, curious, sleepy |
| `seal` (ribbon) | circle, wave, zigzag, drop, heart, triangle, moon, spiral, star, infinity. A first form only uses ribbons that its globe has introduced; a later form may bring a harder one from a globe further on |
| `treat` | an id of kind `treat` in `items.ts` |
| `wish` | its own soft spot: one element and the reason, [see below](#its-own-soft-spot) |
| `ring` | 0 near home, 1, 2 at the edge |
| `daypart` | optional: dawn, day, dusk, night |
| `build` | sturdy, bright, zippy, balanced (default) |
| `rarity` | common, uncommon, rare, epic, legendary. Families have sensible defaults |
| `trick[0]` | one of `TRICKS` in `packages/core/src/content-types.ts` |
| `needs` (later forms) | `{ hearts, thread, item, when: 'day' / 'night' / 'together' / 'walked1km' }`, all optional |

Album numbers are counted automatically. **Never insert in the middle of a released globe:** players have those numbers. The `id` of a released creature stays for ever, its `name` may change: [why](README.md#names-may-change-ids-never-do).

### Its own soft spot

Its element already gives it two soft spots, which it shares with many. `wish` is the third one, and only this one has it. Read its `moment`, `mischief` and `gift` first, then ask: *what would help exactly this one?* Wick says the sentence when the charm has worked, and it stands alone.

- **A tiny joke or a tender truth, at most 60 characters, in Spanish too** (it shares the smallest phone with five charms and the face). Test: would it also fit its neighbour? Then it is not good enough. *"Half a marshmallow"*, *"the third stair"*, *"the good vase"* fit nobody else
- **The element has to make sense by itself**, because a child sees the picture of the charm before it hears the reason: flowers for bloom, a glass of water for splash, slippers or two warm hands for cozy
- **Not** its own element, **not** one of the two that this element needs anyway, **not** what it grumbles at (`packages/core/src/chart.ts`). No two forms of a family need the same. In one globe nobody has the same sentence, every charm is somebody's own soft spot, and none belongs to more than five
- Look at what the others of the same charm say before you write. There are enough questions that answer themselves, naps in which something never happens and songs that are followed by one more
- It is about a need, never about a mistake. It shames nobody, frightens nobody, and passes the copy test of the story bible
- In Spanish (`wish` in `packages/content/src/es/`) it is written as a Spanish joke, and not translated: *"Un cohete sin chispa se queda en parche."*

The forty of [Cozy Hollow](../../packages/content/src/realms/cozy-hollow.ts) are the example. A later form also has another feeling or another ribbon than the form before it, so that it is met anew. The feeling is built into its model: `npm run assets` after a change.

### In Spanish

The same id in the same file of `packages/content/src/es/`: name, texts, `wish` and trick, written as a Spanish joke ([how](TRANSLATE.md)). `npm run content:check` names what is missing.

## 3. Give it a body

Create `packages/content/looks/creatures/<id>.json`. The recipe language, all parts and good examples are in
[`packages/content/looks/README.md`](../../packages/content/looks/README.md). Then look at it:

```bash
npm run looks:check -- <id>                                # what is wrong, in a second
npm run preview -w @game/creature-factory -- <id> --card   # build/preview/<id>.png: all sides, all faces, movements, small, in the Mist
npm run preview -w @game/creature-factory -- <id> --near   # between its family and its neighbours in the album
```

Compare the pictures with section 14 of that README.

## 4. Check

```bash
npm run looks:check        # all recipes, compared with each other
npm run content:check      # words, lengths, links, missing models
npm run assets             # builds the GLB and the sticker
npm run check              # everything else, for example the pages of the album
```

## Done when

- [ ] A child and a grown-up both react to the text
- [ ] The silhouette cannot be mistaken for somebody else's character ([originality checklist](../STORY_BIBLE.md#9-originality-checklist-every-creature-every-pull-request))
- [ ] The names were searched on the web, and the comment says when. No web here? Write "name not searched" under *Where it stands*, and the task stays open
- [ ] You have looked at the picture with `--near`, and `npm run tidy -w @game/creature-factory -- <id>` has put the recipe in order
- [ ] `npm run check` is green
- [ ] A picture of the creature is in the pull request
