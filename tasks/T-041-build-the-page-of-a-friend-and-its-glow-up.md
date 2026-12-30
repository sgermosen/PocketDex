---
id: T-041
title: Build the page of a friend and its Glow-Up
phase: 1
tier: sonnet
size: L
area: app
status: done
needs: [T-021, T-028]
files: [apps/mobile/src/features/creature/index.ts (new), apps/mobile/src/features/creature/CreatureScreen.tsx (new), apps/mobile/src/features/creature/Treats.tsx (new), apps/mobile/src/features/creature/Trays.tsx (new), apps/mobile/src/features/creature/GlowUpScreen.tsx (new), apps/mobile/src/features/creature/care.ts (new), apps/mobile/src/features/creature/names.ts (new), apps/mobile/src/features/index.ts, apps/mobile/src/features/outing/Handshake.tsx, apps/mobile/src/ui/game/ThumbPad.tsx (new), apps/mobile/src/ui/surfaces/Shelf.tsx (new), apps/mobile/src/ui/index.ts, packages/i18n/src/en/creature.ts (new), packages/i18n/src/es/creature.ts (new), packages/i18n/src/en/index.ts, packages/i18n/src/es/index.ts, packages/i18n/src/index.ts, apps/mobile/test/features/creature.test.ts (new), e2e/creature.spec.ts (new), docs/guides/ADD_A_SCREEN.md, apps/mobile/src/features/creature/mouth.ts (new), e2e/creature-people.spec.ts (new), apps/mobile/src/stage/OnStage.tsx, apps/mobile/src/stage/on-stage.ts, apps/mobile/test/stage/on-stage.test.ts, apps/mobile/src/ui/surfaces/RibbonTitle.tsx, apps/mobile/src/ui/surfaces/Sheet.tsx, e2e/tray.spec.ts, e2e/shell.spec.ts]
verify: npx vitest run --project mobile features/creature && npm run e2e -- creature
parts: [screens/creature, screens/glowUp]
---

## Goal
Here a child looks after one friend: turns it, feeds it, helps it grow. It answers "how are you, and what do you need next?". `glowUp` is the great moment of the game, when somebody grows up in a coat of light.
The journey sends children here for four kinds of goals (treats, hearts, levels, Glow-Ups), so all of them must be found without reading.

## Read first
- `docs/guides/ADD_A_SCREEN.md`, above all sections 6, 8 and 11 (not repeated here); `docs/UX_BLUEPRINT.md` sections 1 and 7; `docs/GAME_DESIGN.md` section 7; `docs/ENGAGEMENT.md` E3 and E11
- `packages/core/src/rules/creatures.ts` and `packages/core/src/creature.ts`, both short: every rule of these screens
- `apps/mobile/src/stage/scenes/ShowcaseScene.tsx` and `GlowupScene.tsx`

## What is there already
- `player.creatures[uid]`: `speciesId level love prismatic size nickname? favourite? sinceGlowUp fedDay? fedCount? metAt metRealm`. `player.buddy` (uid or null), `player.team` (up to three uids, their order is the order in
  a Cheer-Off), `player.bag`, `player.wallet`, `player.level` (of the keeper). `const clock = { now: services.clock.now(), tz: services.clock.tz() }`
- Commands and what they refuse:
  - `creature.feed { uid, item }`: `dailyCap` after `BALANCE.creature.feedPerDay` (3) treats of this day, `notEnoughItems`. The treat is `species.treat` = more hearts. Hearts full: the treat is eaten all the same, brings no more hearts, and still counts for goals of the kind `feed`
  - `creature.level { uid }`: `lifetimeCap` (30), `locked` (`levelLimit(player.level)` reached), `notEnoughMoney`. Price `levelCost(level)` → `{ thread, buttons }`
  - `creature.glowup { uid, together? }`: `notReady`, `invalid` (already exactly right). Event `glowup { uid, from, to, isNew }`
  - `creature.buddy { uid | null }`, `creature.team { uids }`, `creature.favourite { uid, on }`, `creature.rename { uid, nickname }` ('' = its own name again; `cleanPetName`, at most 14 letters)
  - `creature.release { uids }`: `forbidden` for favourite, buddy, team and for the last friend. Gives thread: `BALANCE.creature.releaseThread[rarity] + (level - 1) * BALANCE.creature.releasePerLevel`
- `glowUpCheck(player, creature, content, clock, together)` → null or `{ glowUp: { to }, hearts: { have, need }, thread: { have, need }, item?: { id, have }, when?: { need: 'day' | 'night' | 'together' | 'walked1km', ok }, ready }`
- Sounds and flights of `fed`, `love`, `creature.level` and of everything that is earned come by themselves; only `glowup` and `together` are left to this feature (`src/fx/reactions.ts`)
- Stage: `{ kind: 'showcase', subject: { creature: { key: uid, speciesId, prismatic, size } }, realm? }`, a finger turns it, a tap lets it hop and tells `{ on: 'creature', key }`. Cues `{ cue: 'trick', key, trick: species.trick.id }`,
  `{ cue: 'clip', key, clip: 'happy' }`, `{ cue: 'hearts', key }`. `{ kind: 'glowup', from, to, step: 'before' | 'glow' | 'after' }`: `glow` runs 3.4 s and then waits in the light until `after`
- No 3D picture on this phone and in most tests: `<Portrait size={200}>` in `instead` of `OnStage`
- `nav.tray(Component, params, { tall? })` (T-028) opens a sheet that belongs to this screen: it gets `params` and reads everything else from the stores. Four of them here, all in `Trays.tsx`: *More*, the Glow-Up card, the names, *Who takes a break?*
- Thumb places for two: `ThumbPad`. It is in `src/features/outing/` until somebody moves it into `src/ui/game/` (see step 10)

## Steps
1. `index.ts`: `creature: { component: CreatureScreen, presentation: 'full', hud: 'thread' }` and `glowUp: { component: GlowUpScreen, presentation: 'full' }`, one line each; one line in `features/index.ts`.
   Register the new text file `creature.ts` with one import and one name in `packages/i18n/src/en/index.ts` and `es/index.ts`.
   The comments *new texts only change the area files* (first line of both) and *The index files never change* (`packages/i18n/src/index.ts`) are no longer true: correct them, if nobody has done it yet.
2. **`care.ts`**, pure and tested:
   - `treatsFor(player, species, content)` → `{ item, count, favourite }[]`: only treats that are there, the favourite first
   - `eatenToday(creature, clock)`: `fedCount` when `fedDay === dayKey(clock)`, else 0. Never read `player.day`: it changes with the next command only
   - `levelStep(player, creature, content, clock)` → `{ cost, refusal: GameErrorCode | null, missing?: { thread, buttons }, keeperLevel? }`. The refusal comes from a dry run: `execute(player, { type: 'creature.level', uid },
     { ...clock, content })` of `@game/core` changes nothing (in a component: `useGame.getState().wouldRefuse(command)`). `keeperLevel` = the lowest one with `levelLimit(n) > creature.level`
   - `glowSteps(player, creature, content, clock)`: `glowUpCheck` **with `together: true`** (otherwise "for two" could never become ready) as a list `{ kind: 'hearts' | 'thread' | 'item' | 'day' | 'night' | 'together' | 'walked1km', have, need, ok }`
   - `bigStep(...)`: `glowUp` when everything is ready → `level` when it is not refused → null. `letGo(player, uid, content)` → `{ why: 'favourite' | 'buddy' | 'team' | 'last' | null, thread }`
3. **CreatureScreen** with `OnStage` (section 8 of the guide), from top to bottom: header with the name (`nickname ?? species.name`), way back and `sign-dots` (More); `under`: one line with level, `Hearts value={heartsOf(love) + heartProgress(love)}` and, small, the next form
   (`Portrait look` 'friend' or 'shape'; touch: step 6); the friend in the open middle; the panel with treats and the big step. At the right edge (`leftHanded`: left) three round buttons: trick (icon `spark`, label
   `species.trick.name`), buddy (`buddy`), team (`team`), the last two with `held`. The middle keeps at least 160 points, also on 320 x 568. `realm` of the scene = `species.realm`, left out when that is `FESTIVAL_REALM`.
4. **Treats**: a `Shelf` (new in the UI kit, described in T-045, step 3; whoever is first builds it), 64-point plates with picture and number, the favourite with a small heart. A touch feeds; so does dragging a treat up to the mouth (`usePanGesture` with `activeOffsetY: -12` and
   `failOffsetX: [-14, 14]`, so that the strip still scrolls; a circle of 110 points around the middle of the free space counts as mouth). Then `clip: 'happy'` and, with `heartUp`, the cue `hearts`. Three small plates show how many it has
   eaten. After the third: *"Full and happy."*, the strip rests. All hearts full: *"All five hearts are full. It still loves a treat."* No treats: *"No treats in the bag. Wishing wells like to give some."*
5. **Level**: big button *"To level 6"* with `feeling="success"`, above it both prices as `Tag`s (`thread`, `buttons`) with have and need. After it `clip: 'happy'`, the number runs (`Countless`). When refused: no button but one line with a
   picture: *"It grows on when you are keeper level 4"*, *"30 more thread. Every Brumigo you help brings some"*, *"It cannot shine any brighter"*.
6. **Glow-Up card** (tray with `{ uid }`): the next form (a shape until its album page is there), every requirement as a picture with tick or `common.progress`, and one line how to get there: hearts "treats and walks as your buddy", thread, item
   "Wishing wells hide it sometimes", `day` "By day", `night` "In the evening, from five o'clock" (17:00 counts, and it works at home), `together` "Two thumbs: yours and somebody you love", `walked1km` `t.distance(sinceGlowUp)` of 1 km and *"counts while it is your buddy"*, with the
   button to make it the buddy. When all is ready, the big step of the screen is *"Glow-Up!"* (colour `species.tint[1]`) → `nav.push('glowUp', { uid })`. No `glowUp`: the shape is missing and the card says "Exactly right as it is".
7. **Team**: room → joins at the end; inside → leaves; full → tray with the three portraits, *"Who takes a break?"*, the new one takes that place. Buddy: touch again = stays at home. Say once what a buddy does (`tip:buddy`).
8. **More** (tray): rows for name, favourite (`Toggle`), photo (`nav.has('photo')` → `nav.push('photo', { uids: [uid] })`), album page (`species`), and at the very end, quiet, *"Send home"*: `ask` with portrait, *"{name} moves into the garden of memories,
   with a suitcase full of good moments. Its album page stays for ever. You get {count} thread."*, `yes` as `danger`, `no: true`. Refused by `letGo`: the row stays and says why (*"Your buddy stays with you"*). Afterwards `nav.back()`.
9. **`names.ts`**: nobody types a name. `creature.names` is one text with 48 names, separated by commas, own ones per language (*Biscuit, Noodle, Button, Pickle* / *Galleta, Canela, Pecas, Trufa*). `namesOf(text)` splits it, `surprise(names,
   current, seed)` for the dice. Tray: its own name first, dice, then chips of 56 points; a touch says the name aloud (`say`), *"That is its name"* keeps it.
10. **GlowUpScreen**: keep the creature as it is now in `useState` (after the command `speciesId` is already the new one). `before`: *"Ready, Soxolo?"*, one big button; with `when.need === 'together'` two `ThumbPad`s that must be held for 1 s at the same
    time (`toggles={bigButtons}`), and *"Not now"*. For `ThumbPad` move the file to `src/ui/game/`, export it, and change the import in `Handshake.tsx` (T-032 works in that file too: pull before you push). Then `run`, `glow` with sound `glow-up-build`, after **3.6 s
    of an own timer** `after` with `glow-up-burst`; 1.2 s later the card: new name, `moment`, *"A new page"* when `isNew`, big *"Hello, Sockrates!"* → `nav.back()`. Without a 3D picture the same times with two portraits and `LightBurst`.
11. Tests. Unit: midnight (`fedDay` of yesterday), favourite first, all three refusals of level, every kind in `glowSteps`, `letGo` for all reasons, 48 different names per language that `cleanPetName` accepts. e2e with `at: '2026-05-25T15:00'`: feed by touch
    and by drag, third treat, level, Glow-Up of `soxolo` (2 hearts, 120 thread), of `pieceful` (for two), cards of `escargogo` (evening), `mudumpling` (keepsake), `zucchinini` (1 km), `yawnder` (none), name, team of four, let go and refused, unknown uid.
    A friend = `g.give([{ type: 'creature', speciesId: 'soxolo' }])`; `love`, `level` and `sinceGlowUp` are written into the store with `g.stores.game.setState`.
12. Guide (`docs/guides/ADD_A_SCREEN.md`), section 9: one row for `ThumbPad`, now that everybody can use it.

## Easy to get wrong
- Friendship never goes down and nobody is hungry or sad. Never "come back tomorrow", never "it needs you", no red. Level and Glow-Up are offers, not duties
- `glowUp` cannot be left while the light runs: `useLeaveGuard(running ? () => false : null)`. Before and afterwards a touch or "back" leaves at once. The command has already happened: closing the app loses nothing
- `creature.glowup` can still refuse in the last second (17:00 has passed): show `common.error.notReady` and go back. The uid can disappear as well (trade, let go): `EmptyState` with a way to the garden, never a crash
- `forbidden` has the sentence "This is switched off. A grown-up can change it": wrong here, use your own words from `letGo`
- Everything of `Portrait` and the 3D figure must change together: key by `uid + speciesId`. While its pack still loads the stage shows an egg; the page works all the same
- A pet name stays in this family: never in a trade, a gift, a Cheer-Off or a log

## Done when
- [x] The doors "Lives with you" on the page of a species (`features/album/Living.tsx`, T-040) appear by themselves now that `creature` exists: a test in `e2e/creature.spec.ts` goes through one, and its picture was looked at
- [x] A child who cannot read feeds, levels and starts a Glow-Up by pictures alone; everything also works with `bigButtons`, with the names and the order that a screen reader gets in the browser, and without the 3D picture. A real VoiceOver and a real TalkBack listen in T-005
- [x] Every line of `glowSteps` and every refusal was seen in both languages on `small`, `phone` and `tablet`, and two pictures of each screen were taken with `stage: true` and looked at
- [x] `npm run check` is green

## Where it stands
**Found by `everybody` (T-104, 30 December):** `creature`: nothing is left to do. With letters of 2.0 on 320 x 568 the treats begin below the edge of their card and are pulled up. T-104 changed the close button and the bubble in `features/outing/Handshake.tsx` (56 points, the bubble ends above the thumbs), and in `ui/game/ThumbPad.tsx` a long name goes into a second line. When the last treat of a kind is eaten, the next kind hears nothing for 0.4 s (`Treats.tsx`).

- **Works:** the whole page and the Glow-Up, in both languages, on `small`, `phone` and `tablet`: treats by touch and by hand, levels and every reason why one waits, the card with every kind of Glow-Up, buddy, team and "who takes a break?",
  name, photo, album page, sending home, a friend who is gone, the Glow-Up alone and for two (also with `bigButtons` and in the last second before five). `e2e/creature.spec.ts` plays all of it, the unit tests are in `apps/mobile/test/features/creature.test.ts`.
- **Moved:** `ThumbPad` lives in `ui/game/` now, the handshake takes it from there.
- **Looked at by 2026-12-30-a:** played as a child who drums, one in a hurry, tired eyes with the largest letters, somebody who listens, a Spanish family without network, and somebody who has everything (`e2e/creature-people.spec.ts`). Changed:
  - three quick touches bought three levels: the button rests for a second after each one, and costs nothing in between
  - drumming swept away the card of the Glow-Up: "Hello!" comes 0.9 seconds after the words and catches the second touch of a quick finger
  - the page was silent for whoever cannot read: the first thing that is missing, what the thumbs do, the question before the Glow-Up and "who takes a break?" are said by themselves with read aloud, every other line after a touch
  - a friend without the 3D picture hops when it is touched, and so does one that is full when somebody offers it one more
  - an empty bag shows the well; a long name ("Drippopotamus") and the longest moment are no longer cut on 320 points; "Send home" stands in line with its neighbours
  - with the 3D picture on a low phone the camera makes room for two columns of round buttons (`OnStage`), and a treat flies to where the friend stands then; the mouth grows with a tablet
  - a screen reader said "Close" three times on every sheet, now twice: the veil is for hands only (`ui/surfaces/Sheet.tsx`)
- **Missing, and the reason why this is not done:** the whole `npm run check` has to be green once (run here: types of all packages, `biome` on these files, unit tests of the page, `ui` and `stage`, all 23 browser tests of `creature`, which passed in two runs), and somebody has to
  listen with VoiceOver or TalkBack on a real phone. The browser checks order, names and roles, not a real reader. The treat in the hand and two thumbs at once belong to the same look at a real phone.
- **Not ours, but red beside it at 05:56 UTC:** `e2e/shell.spec.ts` "the second touch of a quick finger" and "words that a browser writes": both touch the globe while the curtain of the start still fades. "a long note over a full bag, letters 2" belongs to T-183. The first two wait for the bars at rest since 06:29 UTC and are green.
- **Changed afterwards, with T-028 (06:30 UTC):** two thumbs that are quicker than the picture count on the page for two (`holds: true` in `index.ts`), while *Not now*, *Glow-Up!* and big buttons take no touch for the first 0.4 seconds. `e2e/shell.spec.ts`, "wake a friend"; all tests of the Glow-Up were played again.
- **Seen once:** with the 3D picture the Glow-Up screen can stand there for a moment before the friend has arrived (`stage-glow-before.en.png`). The button works already and the light has its own clock, so nobody gets stuck.

**Checked by the lead, 06:12 UTC:** types of all twelve packages, recipes, content and backlog are green, and all 5,609 unit tests (four were red in the first run because files were just being changed, and green a minute later). `biome` complains about the formatting of three files that others are writing at this moment
(`packages/content/test/never-again.test.ts`, `packages/content/test/words.test.ts`, `tools/test/promises.test.ts`), about nothing of this task.
