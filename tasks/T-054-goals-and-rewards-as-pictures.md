---
id: T-054
title: Show goals and rewards as pictures, and jump to any stage in tests
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021]
files: [packages/i18n/src/vocabulary.ts, packages/i18n/src/en/common.ts, packages/i18n/src/es/common.ts, packages/i18n/test/texts.test.ts, apps/mobile/src/ui/game/goal.ts (new), apps/mobile/src/ui/game/Goal.tsx (new), apps/mobile/src/ui/index.ts, apps/mobile/src/features/gallery/pages/Pieces.tsx, apps/mobile/test/ui/goal.test.ts (new), e2e/support/journey.ts (new), e2e/journey.spec.ts (new)]
verify: npx vitest run --project mobile ui/goal && npx vitest run --project i18n && npm run e2e -- journey
parts: []
---

## Goal
Stages, festivals and quests speak the same small language of goals (`Objective`) and rewards (`Grant`). A child who cannot read has to understand both from the picture. This
task draws them once in the UI kit, because features never import each other. It also gives the tests a way to stand in front of any stage without weeks of walking.

## Read first
- `packages/core/src/content-types.ts`: `Objective`, `Grant`. `packages/core/src/objectives.ts`: `targetOf`
- `packages/i18n/src/vocabulary.ts` and the groups `element`, `effect` in `packages/i18n/src/en/common.ts`: the lists of the game, complete because the compiler asks for every id
- `apps/mobile/src/ui/game/ProgressRibbon.tsx` and `Badges.tsx`: how a small picture with a label is built here
- `e2e/support/game.ts` and `e2e/support/family.ts`: how a helper for tests looks

## What is there already
- `targetOf(o)`: metres for `walk`, otherwise `count`. Goals have no text in the content, only quests have one (`title`, `text`). So the sentence for a goal is missing completely
- Icons (type `IconName`): `steps`, `soft-spot`, `treats`, `heart`, `thread`, `buttons`, `light`, `glow-up`, `pot`, `ribbon`, `medal`, `keeper-pass`, `stage-<StageKind>`, `ribbon-<SealId>`,
  `mood-<MoodId>`, `badge-<ElementId>`, `button-<Rarity>`, `slot-<CosmeticSlot>`, `emote-<EmoteId>`; `iconOr(name, instead)` for names that come from content
- `<ProgressRibbon value label text>`, `<Portrait species size look>`, `<Icon name size label>`, `<Tag>`, `<Words kind lines>`; `useText()` returns `t` with `t.distance(m)`, `t.list([...])`, `t.has(key)`
- `common.progress` = "{have} of {need}", `common.ring.*`, `common.rarity.*`, `common.count.*`
- `GameContent` has `speciesById`, `itemById`, `cosmeticById`, `eventById`. The UI kit never reads a store: content comes in as a prop
- `EMOTES` in `packages/core/src/api.ts`: twelve picture messages. Their icons exist, their words do not. Family parties (T-052) and gifts need the same words
- `useCoversStage` in `apps/mobile/src/ui/surfaces/room.ts` is written for screens with an own opaque ground, but `ui/index.ts` does not export it

## Steps
1. **Words.** Add to `Vocabulary`: `goal: Readonly<Record<Objective['kind'], string | { one: string; other: string }>>` and `emote: Words<EmoteId>`. Write in `en/common.ts`:
   - `goal`: walk "Walk {distance}", purify "Help {count} Brumigo(s)", discover "Find {count} new album page(s)", softspot "Find {count} soft spot(s)", ribbon "Draw {count} ribbon(s)",
     feeling "Name {count} feeling(s)", well "Visit {count} wishing well(s)", feed "Give {count} treat(s)", hearts "Win {count} new heart(s)", levelup "Grow {count} level(s)",
     glowup "See {count} Glow-Up(s)", hatch "Open {count} dream pot(s)", match "Win {count} Cheer-Off(s)", together "Do {count} thing(s) for two". All except walk as plurals (`one`, `other`)
   - `goalFor`, when more is known: `species` "Help {name}", `festival`, `element`, `mood`, `rarity` ("{rarity} or rarer"), `meadow` ("in the meadow or farther out"), `edge` ("at the edge of the
     globe"), `seal` ("Draw {count} ribbon(s): {ribbon}"), `feeling` (with {mood})
   - `emote`: one or two words for each of the twelve, as a screen reader says them ("Hello", "Let's go", "Wait for me")
   - `reward`: `pot` "One more dream pot", `pass` "Keeper Pass, {days}", `xp` "Keeper experience", `meet` "{name} is waiting for you", `seed` "Dream seed with {name}"
   The same in `es/common.ts`. Look up the Spanish words of the game in `common.word` and `docs/STORY_BIBLE.md` section 3 ("despejar la Bruma", "lazo", "maceta de sueños").
   Add `emote: EMOTES` to the list in the test "has a word for every id of the game".
2. **`ui/game/goal.ts`**, pure and tested:
   ```ts
   export interface GoalPicture {
     icon: IconName;
     /** Element, feeling, rarity or festival, small in the corner. */
     about?: IconName;
     /** One certain Brumigo: its portrait instead of the icon. */
     speciesId?: SpeciesId;
     need: number;
     metres: boolean;
     /** Where somebody goes to do it. */
     place: 'globe' | 'garden' | 'match';
   }
   export function pictureOf(goal: Objective, content: GameContent): GoalPicture;
   export function sentenceOf(goal: Objective, content: GameContent, t: Translator): string;
   export interface RewardPicture { icon: IconName; speciesId?: SpeciesId; amount: number; label: string }
   export function rewardOf(grant: Grant, content: GameContent, t: Translator): RewardPicture;
   ```
   - Icons: walk `steps`, purify `stage-purify`, discover `stage-album`, softspot `soft-spot`, ribbon `ribbon-<seal>` or `ribbon`, feeling `mood-<mood>` or `mood-curious`, well `stage-well`,
     feed `treats`, hearts `heart`, levelup `thread`, glowup `glow-up`, hatch `pot`, match `stage-match`, together `stage-together`
   - Place: feed, hearts, levelup, glowup and hatch are done in the `garden`, match in the `match`, everything else outside in the `globe`
   - A `purify` goal may name several things. The first of this order decides the sentence: speciesId, eventId, element, mood, rarity, ring (1 = `meadow`, 2 = `edge`, 0 = no words)
   - Rewards: item its own `icon` and name (`plural` when qty > 1), buttons, thread and light with `common.count.*`, cosmetic `slot-<slot>` and its name, creature, meet and seed the species, pot `pot`,
     pass `keeper-pass`, xp `medal`
3. **`ui/game/Goal.tsx`**, exported from `ui/index.ts` together with the functions above:
   - `<GoalRow goal have content quiet?>`: picture 48 with the small `about` picture 22 in its corner, the sentence, and the progress. Up to six pieces: that many felt dots, filled ones with a stitch
     cross, so that nobody has to count numbers. More pieces or metres: `<ProgressRibbon>` with "{have} of {need}", metres through `t.distance`. Finished: `sign-check` in `colours.good` and full dots.
     `quiet` is for bonus goals: smaller, on paper instead of felt. The whole row is one element for screen readers: sentence, then progress, then `common.button.done` when it is met
   - `<Rewards grants content size?>`: pictures in a row that wraps, the amount as a small `<Tag>` when it is more than one, every picture with its label
   - Export `useCoversStage` from `ui/index.ts` as well (T-050 needs it)
   - Add a block "Goals and rewards" to `Pieces.tsx` of the gallery: one goal of each kind at half way, one finished, the rewards of stage `ch-12`
4. **`e2e/support/journey.ts`**:
   - `goToStage(game, id, { ready })`: every stage before `id` is cleared with one star, all globes before it as well, `id` is the current stage of the active globe. `ready: true` also fills its goals in front of
     the Cheer-Off. Works for guests by writing a changed copy of the player:
     `g.stores.game.setState({ player: { ...player, realm, realms: { ...player.realms, [realm]: {...} } } })`, shapes `RealmProgress` and `StageProgress` in `packages/core/src/state.ts`. Afterwards run
     `{ type: 'flag', key: 'ui:test', value: 1 }`, so that it is saved. Code inside of `game.do` is sent to the browser as text: it cannot use imports, so work out the targets there by hand
   - `makeFriends(game, speciesIds)`: runs `starter.choose` with the first one if nobody has a friend yet (only `content.starters` are accepted), gives the others with `g.give([{ type: 'creature', speciesId }])`,
     returns the uids. The first three are in the team by themselves
   - `winCheerOff(game, stage)`: reads `(await game.state()).player`, plays in the test process with `soloSetup`, `createMatch`, `autoAction`, `playMatch` of `@game/core` and `content` of `@game/content`
     (copy the loop of `cheerOff` in `packages/core/test/support/play.ts`) and runs `match.finish`
5. `e2e/journey.spec.ts`: jump to `ch-04` ready, win it, and expect stage `ch-05`; jump to `bw-01`; one picture of the gallery block.

## Easy to get wrong
- `have` can be larger than the goal, and metres have decimals: show at most the goal, round metres down to tens, and never write "200 m of 200 m" while the goal is still open
- A finished goal is told by a sign **and** a colour, never by colour alone. An unfinished one looks patient, not empty or red. No word like "only", "still" or "left"
- Numbers of children's goals are fitted to their age: always take `need` from the objective that you are given (for quests that is `QuestState.objective`), never from the content again
- An unknown species or item (older content on the phone) must not crash: `iconOr(...)`, the `shape` look or no picture
- Two unfinished tasks of other people also add groups to `common.ts`. Pull before you push and keep both

## Done when
- [x] The test runs `pictureOf` and `sentenceOf` over **every** goal, bonus goal, quest and festival quest of `content`, and `rewardOf` over every reward, in English and Spanish: no missing icon, no brace, no empty text
- [x] The gallery block was looked at in both languages at 320 and 390 points
- [x] A test can stand in front of any stage of any globe with one line
- [x] `npm run check` is green (on GitHub, commit `d0b84dd`: types, privacy and 3,858 of 3,863 tests; the red ones were of T-046, of T-109 and of three tests that are repaired now)

## Where it stands
Everything of this task works: the words, `goal.ts` with its test, `GoalRow`, `GoalPatch` and `Rewards` with their block in the gallery, `e2e/support/journey.ts` with `e2e/journey.spec.ts` (5 tests), the guide.
Missing: nothing.

Decisions, each with its reason:
- **The sentences use the words of the quests in the content** ("Fill 1 new album page", "Fill 1 heart", "Do 2 things together", "Open 1 dream seed"), not the ones of step 1 above: a stage and a quest that ask for the same
  thing should say the same thing.
- **Feelings and rarities are whole sentences per id** (`goalFor.mood.shy`), because Spanish adjectives bend with the number (*tímido, tímidos, con sueño*). Elements are names and keep their capital letter in the
  middle of a sentence, ribbon shapes are ordinary words and get a small one.
- **`progressOf(goal, have, t)`** is a function of its own next to `pictureOf`: it cuts off at the goal and rounds metres down in the steps in which `t.distance` writes them, so an open walk never reads "1.2 km of 1.2 km".
- **`rewardOf(..., met)`** and `<Rewards met>`: the legend of a festival is a reward, and T-053 keeps it a surprise until it was met. Without `met` everybody is shown.
- **The dots are honey, not the colour of the globe.** In Cozy Hollow that is red, and a red dot with a cross looks like a mistake. A reached goal turns green, and a check sits on its picture.
- **A guardian shows its face**, with the Mist in the corner. In the Mist (`look="misted"`) it is a grey cloud that no child would recognise.
- **Growing levels shows a Brumigo with the thread in its corner** (since T-050, instead of the spool of step 2): a spool alone is only a spool.
- **`GoalPatch`**, the round picture alone, is exported too: the path of a festival (T-053) needs it in 72 points. `GoalRow title words` is there already for T-035.
- **`ringing`** on `GoalPatch` and `GoalRow` (added while T-035 was built): a present waits, so the picture glows and swings like a small bell. A festival can use it, too.
- **`inSentences(parts)`** joins what a screen reader says: quests bring their own full stop, the made-up sentences have none, and nobody should hear two.
- **`goToStage(..., { done: true })`** puts the stage itself behind the player as well: `dl-12` with `done` is the end of the whole journey. `STRONG_TEAM` with `STRONG` wins every Cheer-Off.
