---
id: T-050
title: Build the journey with its shelf of globes, and the postcard of a stage
phase: 1
tier: sonnet
size: L
area: app
status: taken
since: 2026-12-30 01:42
by: 2026-12-30-a
needs: [T-021, T-054]
files: [apps/mobile/src/features/saga/index.ts (new), apps/mobile/src/features/saga/SagaScreen.tsx (new), apps/mobile/src/features/saga/GlobeShelf.tsx (new), apps/mobile/src/features/saga/Path.tsx (new), apps/mobile/src/features/saga/StageScreen.tsx (new), apps/mobile/src/features/saga/path.ts (new), apps/mobile/src/features/saga/next-step.ts (new), apps/mobile/src/features/index.ts, packages/i18n/src/en/saga.ts, packages/i18n/src/es/saga.ts, apps/mobile/test/features/saga.test.ts (new), apps/mobile/src/features/saga/one-touch.ts (new), e2e/saga.spec.ts (new), e2e/saga-people.spec.ts (new)]
verify: npx vitest run --project mobile features/saga && npm run e2e -- saga
parts: [screens/saga, screens/stage, texts/saga]
---

## Goal
`saga` is the tab "Journey": where are we, what have we done, what comes next. `stage` is a postcard that slides over it and answers one question: what do we do now? Together they give every walk a
small reason, with an end that can be seen: twelve stops per globe.

## Read first
- `docs/guides/ADD_A_SCREEN.md`. `docs/UX_BLUEPRINT.md` sections 1 and 9, `docs/GAME_DESIGN.md` section 9, `docs/ENGAGEMENT.md` ("Visible path")
- `packages/core/src/saga.ts` (all of it), `packages/core/src/rules/stages.ts` (`stageBonus`, `realmSelect`), `RealmDef`, `StageDef` in `packages/core/src/content-types.ts`
- `packages/content/src/realms/cozy-hollow.ts` from `intro:` on: what a globe looks like as data
- `apps/mobile/src/ui/game/Goal.tsx` and `e2e/support/journey.ts` from T-054

## What is there already
- `useGame((g) => g.content)`: `realms` in order, `realmById`, `speciesById`, `wildByRealm`, already in the language of the player. `useGame((g) => g.player)`: `realm` (the active globe),
  `realms[id]?: { unlocked, stage, stages, cleared, introSeen }` (missing for globes that were never reached), `album[speciesId]?.purified`, `bag`
- `peekStage(player, realm, def)` reads `{ goals, bonus, cleared, stars, bonusClaimed }`. Never `stageProgress`, it writes. `currentStage(player, content)` knows only the active globe and is null when it is
  finished. `goalMet`, `matchOpen(player, def, progress)`, `realmShare(player, realm)` from 0 to 1, `targetOf`
- Rules: a cleared stage has one star, each of its two bonus goals gives one more (a stage with fewer bonus goals gets the missing stars at once). Bonus goals can be done later, but only while their globe is the
  active one. The rewards of a stage come by themselves (`stage.cleared`); the present for three stars has to be fetched
- Commands with `useGame.getState().run(...)`: `stage.bonus {stage}` (refuses `alreadyClaimed`, `notReady`), `realm.select {realm}` (`locked`, `busy` = in the middle of an encounter),
  `realm.introSeen {realm}`, `item.use {item: 'lantern-key'}` (fills the walking goals of the current stage; `notEnoughItems`, `dailyCap`, `notReady`), `flag {key, value}` with keys such as `seen:...`
- `def.bonusRewards ?? [{ type: 'thread', amount: BALANCE.reward.stageBonusThread }]` is the present for three stars
- `GoalRow`, `Rewards`, `pictureOf`, `useCoversStage` (T-054). Icons `stage-<kind>`, `star-button`, `star-empty`, `gift`, `story`, `lantern-key`, `mist`. `<MistVeil amount={1} style>` in `src/fx`
- `realmColours(realm.theme)` and `<ThemeProvider realm>` give buttons the accent of a globe. `useMusic(realm.theme.music as MusicId)`. Sounds and flying rewards after `run` come by themselves (`src/fx/reactions.ts`)
- There is **no 3D scene** for the journey. The gate in the globe already shows the goals of the current stage as lamps (`useGateLamps` in `src/stage/globe/GlobeScene.tsx`), and a touch on it
  opens this screen (T-031)
- `nav.has(id)` says whether a screen exists already. `story`, `match`, `coop`, `garden` and `globe` come from other tasks: leave their buttons out while the screen is missing

## Steps
1. `index.ts` with `saga: { component: SagaScreen, presentation: 'full', tab: 'saga' }` and `stage: { component: StageScreen, presentation: 'sheet' }`, one line each, and one line in `features/index.ts`.
2. **`path.ts`**, pure: `stopsOf(player, realm)` gives for each of the stages `{ stage, state: 'done' | 'here' | 'near' | 'mist', stars, present, x, y }`. `near` are the two after `here`; so the next three
   can be seen, as the charter says. `present` = three stars and not fetched. The way winds from top to bottom: `x` between 0.2 and 0.8 of the width, `y` every 124 points. `wayThrough(stops)` returns the
   SVG path in two parts, walked and not walked. A globe that is not unlocked has no stops.
3. **`GlobeShelf`** (top, `colours.wood`, scrolls sideways): eight snow globes of 84 points drawn with `react-native-svg` in the colours `sky` and `ground` of their theme, the guardian inside
   (`<Portrait bare>`, `look="shape"`, `"friend"` once it was met), a stitched ring that fills with `realmShare`. Locked ones sleep under a cloth. Touching one looks at it; a sleeping one answers
   *"Backyard Wilds is still asleep. It wakes up when Cozy Hollow shines again."* (name of `unlockAfter`), and the page stays where it was. The first look is `params?.realm`, otherwise the active globe.
4. **Path**: an own opaque ground, so call `useCoversStage()`: sky of the globe on top, three soft hills in `ground` and `groundAlt`, the way in `theme.path`, walked parts with a dashed seam. Stops are felt
   patches of 72 points with `stage-<kind>`, below them three small sewing buttons for the stars, the title at `here` and `near`. `here` hops once and wears the lantern of the keeper. The last stop is bigger
   and shows the guardian. Whatever comes after `near` lies behind one `MistVeil`, 240 points high, and is one sentence for screen readers. Friends of this globe who were met (`wildByRealm`) sit beside the way
   (`Portrait size={44} bare`, at most one per stop): touch opens `species`. When the screen opens, it is scrolled so that `here` stands in the upper third.
5. **The one big step** of `saga`, bottom centre, 72 points high, from a pure `bigStep(player, content, looked)`, the first that fits: `looked` is not the active globe → *"To {globe}"* (`realm.select`); `introSeen` is false → *"Listen to
   the story"*; a stage is on → *"Go on: {stage}"* → `nav.push('stage', { id })`; the end of the story was not heard → *"What happened then"*; the globe after this one → *"To {globe}"*; nothing is left → `common.button.letsGo`, `nav.reset('globe')`.
6. **Stories never open by themselves.** Before `nav.push('story', { beats, realm })` set the marker: `realm.introSeen`, and `flag` `seen:outro:<realm>` for the end. For stages one marker per globe:
   `seen:intro:<realm>` and `seen:outro:<realm>:stages`, value = number (from 1) of the last stage whose story was opened. A `story` badge on a stop shows that something new can be heard.
7. **`next-step.ts`**, pure: `nextStep(player, content, realm, def)` returns the first that fits: `earlier` (its turn comes later, with the id of the stage that is on) → `present` → `done` (cleared, no bonus goal open)
   → `travel` (the globe is not the active one) → `match` (`matchOpen`) → `garden` or `walk`, from `pictureOf(goal).place` of the first open goal, for a cleared stage of the first open bonus goal.
8. **StageScreen** as a postcard: picture strip in the colours of the globe with the big `stage-<kind>` or, for a Cheer-Off, the guests (`Portrait look="misted"`, in their order) and `def.match.name`; title; first
   line of `def.intro` with `CharacterPortrait` and a button to hear all of it; the goals as `GoalRow` with one star, every bonus goal with its own star; `Rewards` ("For you"), and beside three small
   stars the present. The footer has **one** big button from `nextStep`: *To the Cheer-Off* (`match`), *Let's go!* (`nav.reset('globe')`), *To the garden*, *To {globe}*, *First: {stage}*, *Open the present*, *Done*.
   Below it, only for a stage whose Cheer-Off is open or won: *Cheer together* → `nav.push('coop', { stage: id })`.
9. **Lantern Key**: one quiet row, only when `bag['lantern-key'] > 0`, the stage is the current one, and a walking goal is open. `ask()` first: *"It opens this gate as if you had walked. The metres count nowhere else."*
10. After a won guardian Cheer-Off the last goal is open: *"{name} is waiting for you on the next walk"*, button *Let's go!*.
11. Tests: `path`, `bigStep`, `nextStep` for a new player, the middle, a finished globe, another globe, a locked one. `e2e/saga.spec.ts` with pictures: new player; `ch-06` with a finished path above;
    `bw-01` with the first globe finished; a sleeping globe; the postcard of `ch-04` before and after its goals, of `ch-12` after the match, with a present, with a key; small phone and tablet.

## Easy to get wrong
- Reading must not write: no command when the screen opens. A second look changes nothing
- `realm.select` with an open encounter is refused with `busy`: show `t('common.error.busy')` in a toast and stay
- No key in the bag: show nothing. Never offer keys, packs or the shop here (charter: nothing is ever offered after a failure). No dot on the tab for a present, it waits for ever
- Never write how many stops are left, how long somebody was away or what others have reached. The Mist hides, it does not threaten
- "Let's go" goes home to the globe with `nav.reset`, so that nobody walks with a postcard over the map. An outing starts there, never here
- The words of the quests are in a file of their own, `quests.ts` (T-035)
- An unknown `params.id` (older content): `EmptyState` with `common.error.notFound` and a way back
- With large letters titles need two lines. Left-handed: the big step stays in the middle. Grey is not enough for "locked": the cloth has a shape

## Done when
- [x] A new player sees one stop to go to, a finished globe and all eight globes finished look right and have a big step
- [x] Every value of `nextStep` was reached in the browser test, and the big button does what it says
- [ ] A child who cannot read sees from the pictures what to do for each of the 14 kinds of goals
- [x] Pictures of all states were looked at in English and Spanish, and the look-over has no complaints
- [ ] `npm run check` is green

## Where it stands
All eleven steps are built, both screens are registered, and somebody who had not built them has played them.
- **Works:** the shelf, the way, the big step, the postcard, the presents, the Lantern Key, all in both languages. `e2e/saga.spec.ts` (every state) and `e2e/saga-people.spec.ts` (five people) are the proof.
- **Looked at by 2026-12-30-a:** played as somebody who drums, somebody in a hurry, a grandmother with large letters, somebody with a screen reader and a Spanish family without network. Repaired, with tests in `e2e/saga-people.spec.ts` (what is only to look at has pictures):
  - a second quick tap on a stop closed its postcard again (`ui/surfaces/Sheet.tsx`, for every sheet: together with T-040)
  - drumming on "Open the present" closed the card and landed on the tab bar; drumming on "To Backyard Wilds" opened a story there; two fingers opened two screens (`one-touch.ts`)
  - the reader of the screen heard the whole way first and the name of the globe near the end; now name, shelf, stop by stop with its friends, Mist, big step. It hears how many stars a card has
  - "Quiltimoth is waiting for you" stood over the button "To the Cheer-Off" when the guardian had gone away again
  - without letters: every goal, and the paper of a sleeping globe, is said after a touch; a card without a story says what there is to do when the family has everything read aloud
  - with large letters the name of a stage was cut on the big button; beside the stop it was cut by the hill, so it is left out there when there is no room
  - two quick touches on the Lantern Key are one question (this test came after the repair, nobody has seen it fail)
  - to look at: things of the globe on every postcard, the glow of the last stop was cut off, the Mist began with a hard line, "let a Brumigo grow" shows a Brumigo and not only a spool
- **Garden and Cheer-Off:** both screens are there now (T-043 and T-051 are still in work), and the test presses the button into each. "Cheer together" is left out until `coop` exists (T-052); the test looks with `nav.has` and expects it by itself then.
- **Not ticked, the third line:** the stages use 13 of the 14 kinds of goals (`hatch` is in none), and each has its own picture, but no child has looked. Only people can say it (T-004). Whoever closes this task decides whether it waits for that.
- **Not ticked, the last line:** the whole `npm run check` was not run by the second pair of eyes. Types of the app and of the browser tests, biome on these files, the unit tests of the journey and of `ui`, `npm run e2e -- saga` (19 tests) and `tasks -- check` are green.
- **Next step:** run `npm run check`, decide about the third line, say `done`.
- Nobody has seen it on a real phone. The Mist is only drawn while nothing lies above the journey: in the browser its drawing board broke when a story was closed.
