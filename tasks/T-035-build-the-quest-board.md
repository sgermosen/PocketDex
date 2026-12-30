---
id: T-035
title: Build the board with the quests that wait
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021, T-054]
files: [apps/mobile/src/features/quests/* (new), apps/mobile/src/features/index.ts, apps/mobile/src/ui/game/Goal.*, apps/mobile/test/features/quests.test.ts (new), packages/i18n/src/en/quests.ts (new), packages/i18n/src/es/quests.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, packages/i18n/src/index.ts, packages/i18n/src/en/saga.ts, packages/i18n/src/es/saga.ts, docs/guides/ADD_ITEMS_AND_QUESTS.md, e2e/quests.spec.ts (new)]
verify: npx vitest run --project mobile features/quests && npx vitest run --project i18n && npm run e2e -- quests
parts: [screens/quests]
---

## Goal
Four small ideas for the walk: three that everybody can do alone and one for two. They wait as long as it takes. The board is a sheet over the globe that is read in five seconds on the pavement: what is there to do, how far is it,
and what rings because it is done.

## Read first
- `docs/guides/ADD_A_SCREEN.md`; `docs/UX_BLUEPRINT.md` section 10, line `quests`; `docs/GAME_DESIGN.md` section 12; `docs/ENGAGEMENT.md` rules E4, E7, E10
- `packages/core/src/rules/quest-board.ts` (whole file) and `walkQuests` in `packages/core/src/quests.ts`: which quests stay and which make room
- `apps/mobile/src/ui/game/Goal.tsx` and `goal.ts` from T-054: `GoalRow`, `Rewards`, `pictureOf`
- `packages/content/src/quests.ts`: title and text of every quest

## What is there already
- `player.quests`: `walk` (`QuestState[]`, one for each of the tiers `walk`, `purify`, `care`, `together`), `family` (none or one), `stitches` (0 to 2), `events` (festivals, they belong to T-053). A new player has a board from the first command on
- `QuestState { id, objective, progress, others?, claimed }`. `others` = what the rest of the family did, only for the family quest. `questDone(q)`, `targetOf(q.objective)`, `OWN_TIERS` = `['walk', 'purify', 'care']`, all from `@game/core`
- `content.questById.get(id)` → `{ id, tier, title, text, objective, rewards }` in the language of the player, or undefined for a quest that this version of the content does not know
- `run({ type: 'quest.claim', id })` → event `quest.claimed { id, grants, bonus? }`. Refuses `notFound`, `alreadyClaimed`, `notReady`. A claimed quest stays on the board until the next walk begins
- Every third claimed quest of `OWN_TIERS` fills the button card (`BALANCE.quests.stitchesPerCard` = 3): `stitches` is 0 again and the event has `bonus` (`BALANCE.reward.buttonCard`: 40 buttons, 40 thread)
- `run({ type: 'quest.swap', id })`, only for quests of `walk`. Refuses `notFound`, `alreadyClaimed` (claimed or done), `dailyCap` after `BALANCE.limits.questSwapsPerDay` (3); used so far: `player.day.uses['quest.swap'] ?? 0`
- Sound, touch and flying rewards of a claim come by themselves (`quest.claimed`, `wallet`, `item` in `src/fx/reactions.ts`). The note *"Done: ..."* of a finished quest opens this screen, and stays away while it is in front
- `activeEvents(content, { now: services.clock.now(), tz: services.clock.tz() })`: festivals of this day, each with `name`, `theme.icon`
- Whoever forgets to claim loses nothing: finished quests are paid out when the board changes

## Steps
1. **Words in an own file.** `saga.ts` says in its first line that it holds the words for quests too. It belongs to the journey (T-050), so quests get their own file and nobody waits for the other one: `packages/i18n/src/en/quests.ts` with
   `export const quests = { ... } as const;` and `es/quests.ts` with `as const satisfies Translation<typeof source>`, like every other area. Register it once: one import and one name in `en/index.ts` and in `es/index.ts`, behind `parents`.
   Correct what is no longer true: "and quests" in the first lines of both `saga.ts` (leave them alone while somebody has taken T-050), "Complete: new texts only change the area files" in both `index.ts`, "The index files never change" in `packages/i18n/src/index.ts` (a new area is one line in each).
   The title is the same word as on the button of the globe (`home.side.quests`): *"Quests"*, *"Misiones"*. Below it one quiet line says what they are: *"They wait for you."* · *"Te esperan sin prisa."*
2. **`board.ts`**, pure and tested:
   ```ts
   export interface Entry { quest: QuestDef; state: QuestState; have: number; need: number; look: 'open' | 'ringing' | 'done'; swap: boolean }
   export interface Board { own: Entry[]; pair: Entry[]; family: Entry[]; stitches: number; next: Entry | null }
   export function boardOf(player: PlayerState, content: GameContent): Board;
   ```
   `have` = `progress + (others ?? 0)`, at most `need`. `ringing` = done and not claimed. `swap` only for open ones of `walk` while swaps are left. `next` = the first ringing one from top to bottom. Unknown quests are left out.
3. **`quests: { component: QuestsScreen, presentation: 'sheet' }`**: `Page` with title, icon `quests`, `onBack={nav.back} backSign="close"`.
4. **One card per quest.** `GoalRow` gets a new optional property `words?: string` that replaces the made-up sentence: here `quest.title` as heading and `quest.text` below. The numbers come from `state.objective`, which is fitted to the legs of the player:
   never print the metres of `quest.objective`. Below it `<Rewards grants={quest.rewards} content={content} size={28}>`. The one for two (`pair`) stands last and wears `hand-in-hand` with *"For two"*.
5. **Swap.** A small `IconButton icon="sign-swap"`, label *"Something else instead of {quest}"*. `progress > 0`: ask first, *"Something else instead? The start you made stays with the old one."* The new card turns over like a page, in calm mode it fades in. No swaps left:
   the arrows are gone, without a word about it.
6. **Ringing.** The card turns to `look="felt"`, its picture swings like a small bell for 0.8 s every 4 s (calm: a still glow and a `sign-check`), and the `footer` shows one big button **Collect** for `next`. A touch on the ringing card does the same. After the
   claim it becomes quiet and small, title and check only, and the button moves on to the next one that rings. One touch = one quest: every reward has its moment.
7. **Button card.** A strip of felt with three button holes and `stitches` sewn buttons; at its end small `<Rewards>` of `BALANCE.reward.buttonCard`. A claim sews one on: 0.5 s with a dotted line. Is there a `bonus` in the event, show three for 1.5 s with
   `playFx('confetti', { at })`, then the empty card: the state has already jumped from 2 to 0. The label says *"{have} of 3 buttons on the card"*.
8. **The family one**, under its own small heading *"All of us together"*: the same row with `have` and `need` of everybody, never who did how much. `nav.has('family')` → a quiet door *"To the kitchen table"* (`nav.reset('family')`), where the same quest stands as a jar (T-060).
9. **Festival.** While `activeEvents` has one and `nav.has('festival')`: a `Row` with `iconOr(event.theme.icon, 'sun')` and its name → `nav.push('festival')`. Its quests are told there, not here.
10. When everything of `walk` is claimed: `EmptyState`-like line at the end, *"All done. The next ones come along with the next walk."* No door to it, no time.

## Easy to get wrong
- **A swap changes more than one card.** `putUpQuests` also pays what is finished and puts fresh quests into the places of claimed ones. Draw the board from the state again, never patch one card; `quest.claimed` may be among the events of a swap
- No clock, no date, no word like today, daily, new, still, only, last. `docs/guides/ADD_ITEMS_AND_QUESTS.md` calls them "daily": that is old, leave the word out of the game and correct it there
- A walking quest may show 0 m for a while: metres arrive every five seconds, that is no mistake
- Selectors return what is stored: `useGame((g) => g.player.quests)`, then `useMemo(() => boardOf(...))`
- The sheet is open while somebody walks. It must not jump: a card keeps its place when it is done, nothing is sorted by progress
- After sunset and without an outing the board looks the same. It is no reason to go out again and never says so

## Done when
- [x] Unit tests of `boardOf`: new player; one of each look; the family one with `others`; three swaps used up; unknown quest; a `little` and an adult see different metres for the same walking quest
- [x] e2e: the board of a player is chosen by chance, so read it from `(await game.state()).player.quests` and write progress into a copy of the player with `g.stores.game.setState(...)`, then any `g.run({ type: 'flag', key: 'ui:test', value: 1 })`. Played: collect two,
      swap one with and one without a start, the third stitch with its bonus, four swaps, the note of a finished quest opens the sheet; once T-053 is done also the row of a festival after `await g.festival('home-lights')`
- [x] Pictures of open, ringing, collected, full card and everything done with `also: ['small', 'tablet']`, in both languages, looked at: a child who cannot read knows what to do and what it gets
- [x] `npm run missing -w @game/i18n` finds no gap in `quests`, and `texts/quests` is there in `npm run status -- --details`
- [x] `npm run check` is green, except for unfinished files of others (see below)

## Where it stands
**Works:** everything of this task. `e2e/quests.spec.ts` plays it (15 tests), `test/features/quests.test.ts` tests the board (8 tests), all pictures were looked at. The row of a festival leads to its poster since T-053 is there, and back again:
*during a festival the board leads to its poster* plays it after `await g.festival('home-lights')`. The door to the kitchen table is there as well (T-060). `use-guide.ts`, which leads the eye, lives in `apps/mobile/src/ui/surfaces/` now, because the
poster does the same.

**Somebody else has played and attacked it on 30 December:** all 39 quests open, ringing and collected at 320 and 390 points in both languages, the open ones also at 360; left hand, big buttons, calm, reading aloud, large letters; card, button and arrow touched
twice and too early; closed in the middle of a full card, of a question and right after a claim; without network, late in the evening and over midnight; quests that this phone does not know. No present was ever lost or paid twice. What was repaired then is marked "(Review)".

**`npm run check` on 30 December, 03:24, in the shared tree:** lint, recipes, content and backlog green, 4577 of 4580 tests. Red was nothing of this task, only what others were writing in that minute: longer one-time passwords (T-084, 2 tests), the friends
(T-062, 1 test and types), the types of `boot.ts` (T-096) and of `state/device.ts`.

Decisions, each with its reason:
- **The sheet is `tall`.** Collected cards become small; a sheet as high as its content would sink with every touch.
- **The button card lies in the footer, right above *Collect*.** The touch and what it does are in one place, and it can be seen wherever the list stands. In the list it would be out of sight on small phones.
- **Title and way back stay where they are, only the list below them scrolls.** They used to scroll away with it, and because the board leads the eye by itself, a small phone opened without any visible way home. (Review)
- **On phones lower than 640 points the quiet line below the title is left out:** in its place the second quest looks in from below. Otherwise the board looked as if there was only one. (Review)
- **The list is a `ScrollView` of its own** (`Page scroll={false}`), because the eye is led (`use-guide.ts`): when the sheet opens and a second after each touch it moves to the next one that rings, if that one cannot be seen completely.
  Never by itself while somebody reads. A card that is higher than the room for it shows its beginning: what it is counts more than what it brings (Review). It uses `useEdges` and `SoftEdges` of the kit, like every page.
- **The arrow stands at the right end of the presents;** below the picture for the left hand and on phones narrower than 375, where presents and arrow do not fit side by side. (It was 360, and on the many phones that are exactly 360 points wide
  every second card had its presents in two rows. Review)
- **Everything on the board can be heard with a touch** (`Heard.tsx`): an open quest (its picture swings once), its presents ("60 buttons and Wind Chime": nobody knows them by the picture alone; Review), a collected one and the button card. It gives way a
  little under the finger. Whoever cannot read learns what it wants and what it is good for. For a screen reader the row says the same without a touch. Wick says the good end, so that this can be heard as well.
- **A second touch within 0.4 s belongs to the first.** A small or trembling finger touches twice, and *Collect* stands in the same place for the next quest: without this one trembling touch would take two presents, or change two cards.
- **A collected card keeps its small picture** beside the title: a child that cannot read knows which one it was.
- **Wick comes with his good end when the last card has become small,** not before: his bubble used to lie over the line that was still gliding into its place. (Review)
- **"Done" stays in the place of the button for a second** after the last claim, so that the button card does not slide away while a button is sewn on. After a full card it is there for 1.9 s even if something else rings:
  with one more touch the card would be empty before anybody has seen it full.
- **A button that is sewn on can be heard** (`sticker-press` after 0.5 s, `ui-success` for the third one). The sounds of the rewards themselves come from `reactions.ts`.
- **`GoalPatch` and `GoalRow` have `ringing`** (glow, 0.8 s of swinging every 4 s, only the glow in calm mode), so that a festival (T-053) and a stage can ring in the same way.
- **A refused claim or swap is a soft "no" without words.** It only happens when the board has changed under the finger, and then the new board is there already. The words of the rules say "today", which has no place here.
- The title is `home.side.quests`, the very same word as on the button of the globe, not a second copy of it.
- **Quests speak like stages with the same goal** (Review): "Help 1 Cozy Brumigo" with the element as a name, which `test/ui/goal.test.ts` compares in every language, and "Let your Brumigos grow 2 levels" instead of "Raise a level 2 times", also in two
  festivals. The Spanish texts were right already.
- **The footer of every `Page` is as wide as what lies above it** (`ui/surfaces/Page.tsx`): on tablets the button card and *Collect* were 32 points narrower than the cards. This concerns every screen with a footer. (Review)
- New cards turn over with `FlipInEasyX`, the others glide with `LinearTransition`: first use of layout animations in the app. They follow "reduce motion" of the phone by themselves.
- **The mark on the globe** counted collected quests as well. Now each button counts the presents behind it: the board those of `walk` and `family`, the festival its own (`presentsIn` in `features/globe/now.ts`).
- **Two tests of the globe failed now and then** ("from a sleeping globe", "walks from the sofa"), because by chance somebody stood within reach at the first step. `nobodyInReach` in `e2e/globe.spec.ts` lets those have been met already.
