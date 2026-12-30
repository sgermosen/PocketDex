---
id: T-043
title: Build the garden screen with dream pots and everybody who lives there
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021, T-028]
files: [apps/mobile/src/features/garden/index.ts (new), apps/mobile/src/features/garden/GardenScreen.tsx (new), apps/mobile/src/features/garden/PotTray.tsx (new), apps/mobile/src/features/garden/Everybody.tsx (new), apps/mobile/src/features/garden/pots.ts (new), apps/mobile/src/features/garden/friends.ts (new), apps/mobile/src/features/garden/places.ts (new), apps/mobile/src/features/garden/PotChips.tsx (new), apps/mobile/src/features/garden/Painted.tsx (new), apps/mobile/src/features/garden/Meadow.tsx (new), apps/mobile/src/features/garden/Newcomer.tsx (new), apps/mobile/src/features/garden/use-arrival.ts (new), apps/mobile/src/features/index.ts, apps/mobile/src/contracts/stage.ts, packages/i18n/src/en/garden.ts, packages/i18n/src/es/garden.ts, apps/mobile/test/features/garden.test.ts (new), e2e/garden.spec.ts (new)]
verify: npx vitest run --project mobile features/garden && npm run e2e -- garden
parts: [screens/garden, texts/garden]
---

## Goal
The garden is home: all friends in one meadow, dream pots that grow with every real step, and the way to everything around it (friend, stall, wardrobe, photo). It is where a family lands when no walk is possible, so
there is always one kind thing to do and nothing that has to be done.

## Read first
- `docs/guides/ADD_A_SCREEN.md`, above all section 8 (3D picture); `docs/UX_BLUEPRINT.md` sections 1 and 8; `docs/GAME_DESIGN.md` sections 7 and 8; `docs/ENGAGEMENT.md` E1, E3, E11
- `packages/core/src/rules/garden.ts` (62 lines). `Pot`, `NamedSeed`, `Creature` in `packages/core/src/state.ts`
- `apps/mobile/src/contracts/stage.ts`. The scene itself is T-042: build at the same time, with the painted sky of the tests in the background

## What is there already
- `player.pots: { id, seed: null | { speciesId, pool, meters, walked, plantedAt } }[]`: one pot at the beginning, four at most. Ready when `walked >= meters`; it waits for ever
- Seeds: items whose `effect.type === 'seed'` (`seed-small`, `seed-bright`, `seed-grand`: 800, 1,500, 2,500 m) in `player.bag`, `effect.pool` names an entry of `content.seedPools` `{ id, name, species[] }` with 86, 51 and 21
  Brumigos from **all** globes. Named ones in `player.seedBox: { id, speciesId, meters }[]` (nothing in the shipped content gives one yet, but the rules and a grant know them)
- `run({ type: 'pot.plant', pot, item })` or `{ pot, seedId }`: refuses `busy`, `notEnoughItems`, `notFound`. `run({ type: 'pot.open', pot })`: `notReady`; event `hatched { creature, isNew }`. Sound and note of planting, ready and hatched come by
  themselves, and the tab gets its quiet dot (`src/nav/ShellBars.tsx`)
- `creature.release { uids }`: `forbidden` as soon as one of them is favourite, buddy or in the team, or nobody would stay. Thread per friend: `BALANCE.creature.releaseThread[rarity] + (level - 1) * BALANCE.creature.releasePerLevel`
- `glowUpCheck(player, creature, content, clock, true)?.ready` (the `true` stands for "with somebody": it can be started). `heartsOf(love)`
- Scene `{ kind: 'garden', focus? }` (T-042, built): `focus` = a uid or `pot-<id>`. Taps: `{ on: 'creature', key }`, `{ on: 'pot', id }`, `{ on: 'ground' }` and `{ on: 'door', to: 'shop' | 'wardrobe' | 'photo' }`. The scene picks who is seen
  (7 to 16), the list below shows everybody. By day and at night: it looks at the real clock by itself
- `potsOnScreen(count, screen, covers)` from `apps/mobile/src/stage/scenes/garden-view.ts`: the lower edge of every pot on the screen, `{ x, y }` in points. The chips belong right below, 56 points fit on the grass on every screen. Only with four
  pots on the smallest phone they stand 63 points apart
- For the browser tests with `stage: true`: `g.stage(80_000, true)` waits for everybody, `g.touchables()` tells where friends, pots and doors are at this moment, `g.touched()` what was reported. `e2e/stage.spec.ts`, `garden`, shows how
- `nav.has(id)`: `shop` is T-049, `wardrobe` T-045, `photo` T-046, `creature` T-041

## Steps
1. `garden: { component: GardenScreen, presentation: 'full', tab: 'garden', hud: 'thread' }`, `useMusic('garden')`. Correct the header comments of `en/garden.ts` and `es/garden.ts`: caring for a friend has its own file `creature.ts` (T-041).
2. **`pots.ts`**, pure:
   - `potsOf(player)` → `{ id, state: 'empty' | 'growing' | 'ready', left, share }[]` with `left` = metres that are missing
   - `seedsOf(player, content)` → `{ kind: 'mystery', item, count, meters, species[] } | { kind: 'named', id, species, meters }`, named ones first; a pool without species is left out
   - `nextStep(player, content, clock)`, the first that fits: `open { pot }` (ready) → `glowUp { uid }` (somebody is ready) → `plant { pot }` (an empty pot and a seed) → `care { uid }` (buddy, else the first of the team, else the newest) → `walk`
3. **`friends.ts`**, pure: `sorted(player, content, by: 'newest' | 'name' | 'globe', locale)`, names with `localeCompare`; `keeps(player, uid)` = `'favourite' | 'buddy' | 'team' | null`; `threadFor(player, content, uids)`.
4. **Screen** with `OnStage` (section 8 of the guide), never a `Page` (it would catch every touch of the picture): the big step is the `footer`, the round buttons are `side`, the chips are `children` at the lower edge. From below:
   - the big step, 72 points: *"Open the dream pot"*, *"Soxolo is ready to glow"*, *"Plant a dream seed"*, *"Look after Snoozle"*, *"Let's go!"* (`nav.reset('globe')`)
   - directly above it, on the grass, one chip of at least 56 x 56 per pot, 64 points apart, so that they stand below the pots of the picture: `pot` with a plus, `sprout` with `t.distance(left)`, `glow-up` with *"Open"*. They are **not** part of
     `covers`: the camera leaves about 60 points of free grass there
   - at the right edge (`leftHanded`: left) round buttons of 56 points: everybody (`brumigo`), stall (`shop`), wardrobe (`outfit`), photo (`photo`); only those that `nav.has` knows. Same targets as the doors of the picture
5. **Touch a friend** (picture): `focus` = uid, the big step becomes *"Visit Soxolo"* → `nav.push('creature', { uid })`, above it name, level and `Hearts`. Bare ground, back or 20 s without a touch end the focus. A second touch on the same
   friend opens its page at once. With `readAloud` the name is said.
6. **`PotTray`**, `nav.tray(PotTray, { pot })` (T-028): one pot. It wishes the scene with `focus: 'pot-<id>'` by itself, and when it closes, the garden comes back as it was:
   - *empty*: the seeds as cards: picture, name, *"wants to walk 800 m"*, and **who can be inside, before anything is planted**: a strip of small `Portrait`s of all `species`, friends in colour, the others as shapes, with the line *"Somebody of these 86 is
     asleep inside."* Use a `Shelf` (T-045, step 3) if it is there, else a horizontal `FlatList`; load no packs for it. Named seed: portrait and *"Soxolo is asleep inside."* Button **Plant**. No seeds: *"Wishing wells hide a dream seed sometimes."*, nothing to buy
   - *growing*: sprout, `ProgressRibbon` with *"Another 400 m"*, the same strip, and unless `player.safety.gentle`: *"The pot counts your steps outside, not the sofa."*
   - *ready*: no tray, a touch opens it at once
7. **Hatching**: `pot.open` → `focus` = the new uid (the scene lets it climb out of the pot) → after 1.2 s of an own timer a card: portrait, name, `moment`, *"A new page in your album"* when `isNew`, the big *"Hello, Snoozle!"* → `creature`.
   A touch beside it ends it. Without the 3D picture (`useStageMissing()`) the card comes at once with `playFx('burst')`.
8. **`Everybody`**, `nav.tray(Everybody, {}, { tall: true })`: `Segmented` newest, name, globe; `FlatList` with 3 columns (4 from 380 points on, 6 on a tablet): `Portrait` 72 with nickname, level and, for `keeps`, a small sign (`heart`, `buddy`, `team`). Touch → `creature`.
   Quiet button *"Send home"* → choose mode: ticks, those with `keeps` cannot be chosen and say why; at the bottom *"Send 3 home"* → one `ask` (*"3 friends move into the garden of memories. Their album pages stay for ever. You get 48 thread."*, `danger`,
   `no: true`) → one `creature.release` for all.
9. Tests. Unit: `nextStep` for all five answers and their order, `seedsOf` with an unknown pool, `potsOf` with 1 and 4 pots, sorting in Spanish, `keeps`. e2e with `at: '2026-05-25T15:00'`: first visit with one friend; plant `seed-small`;
   growing (`g.walk` during an outing makes `left` smaller, `g.stroll` does not); ready → open → page; four pots; forty friends, two sent home, buddy refused; night (`21:00`); small, tablet, left-handed. Two pictures with `stage: true` as soon as T-042 is done.
   Grants for `g.give`: `{ type: 'creature', speciesId }`, `{ type: 'item', id: 'seed-small', qty: 1 }`, `{ type: 'pot' }`, `{ type: 'seed', speciesId: 'soxolo', meters: 800 }`. A ready pot: write `walked` with `g.stores.game.setState`

## Easy to get wrong
- **`seed.speciesId` of a mystery seed is a secret** that lies in the state: never show, load, log or say it when `pool.length > 1`. (Its pack is loaded all the same, without a word on the screen: `state/packs.ts`. Otherwise somebody would hatch as an egg.)
- Metres that are missing are "another 400 m", never "only", and no time. A ready pot does not run away, dry out or call
- The dot on the tab, the note and the big step are enough: nothing opens by itself when the garden is entered, no card, no question
- `player.pots` can change while the tray is open (metres arrive): compute from `player` each time, keep only the id
- The list needs `FlatList`: families have hundreds of friends. A selector never returns `Object.values(...)`
- The screen sleeps under every full screen and wakes with the old `focus`: if that uid is gone meanwhile, drop it

## Done when
- [x] A child who cannot read plants, waits, opens and visits the new friend; all of it also without touching the 3D picture
- [x] `nextStep` never offers something that is refused afterwards (unit test: every answer is tried with `execute`)
- [x] Pictures of all states in both languages were looked at, also `small`, `tablet`, `leftHanded`; no complaints of the look-over
- [x] `npm run check` is green

## Where it stands
**Found by `everybody` (T-104, 30 December):** `garden`: a screen reader found no heading; `OnStage` has `spoken` for that now. Repaired.

**Works:** every step above, on phones with and without the 3D picture, both hands, both languages. All 17 browser tests of `e2e/garden.spec.ts` pass, and the pictures were looked at.

**Looked at by 2026-12-30-a**, who had not built it. Played as five people, repaired, each mistake with a test:
- The round buttons lay on the friends and pots at the right of the 3D picture, with four pots on every phone. Now they are one row: on the grass above the big button, on phones lower than 720 points in the sky below the HUD
  (`onGrass` in `places.ts`). The column at the edge and its second column for the lowest phones are gone. This differs from step 4; the reason is in the journal. The one closest to the thumb is *Everybody*, for both hands.
- A finger on the picture while somebody was coming out of a pot skipped its name and story. Two fingers on two ready pots opened both, and the first friend was never seen. Now nothing in the picture answers until "Hello" is there (`isComing` in
  `use-arrival.ts`); the round button back and the back of the phone always do.
- Screen readers heard "?" 86 times below every seed, and "Back to the garden" twice. A garden without any friend was an empty sky; it says now who will live there.
- Phones without the 3D picture have a painted garden (`Meadow.tsx`): grass, fence, lamps that shine in the evening, stars. The number of seeds is a badge as in the bag.

**Missing:** one whole `npm run check`, by whoever may run it: nothing else stands between this task and `done`. Its parts for these files are green: types, biome, the tests of the garden and of all texts. In the tests of the app only files of
others were red at that moment: `rules.test.ts` for `CreatureScreen.tsx` (T-041), `WardrobeScreen.tsx` (T-045) and `festival/Headline.tsx` (T-053), `check-privacy.test.ts` for `features/festival` (T-053).

**Weak spots:**
- On phones of 568 points the moment of a newcomer can be a line longer than its card and scrolls (*Grandoze* in English), as `frameOf` in `stage/on-stage.ts` wants it. The note "Keeper level 2!" lies on the friend there for the first two seconds.
- Never seen on a real phone: how the hatching in the 3D picture and the card below it follow each other (`use-arrival.ts`), and in which order TalkBack finds the pots.

**First thing to look at:** `npm run e2e -- garden`, then `.shots/garden/stage-four-pots.*.png`, `four-pots.*.png` and `night.*.png`.

**Checked by the lead, 06:12 UTC:** types of all twelve packages, recipes, content and backlog are green, and all 5,609 unit tests (four were red in the first run because files were just being changed, and green a minute later). `biome` complains about the formatting of three files that others are writing at this moment
(`packages/content/test/never-again.test.ts`, `packages/content/test/words.test.ts`, `tools/test/promises.test.ts`), about nothing of this task.
