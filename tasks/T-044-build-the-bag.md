---
id: T-044
title: Build the bag, sorted by what things do
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-021, T-028]
files: [apps/mobile/src/features/bag/index.ts (new), apps/mobile/src/features/bag/BagScreen.tsx (new), apps/mobile/src/features/bag/Guests.tsx (new), apps/mobile/src/features/bag/pockets.ts (new), apps/mobile/src/features/bag/use.ts (new), apps/mobile/src/features/bag/use-now.ts (new), apps/mobile/src/features/bag/Pockets.tsx (new), apps/mobile/src/features/bag/Chosen.tsx (new), apps/mobile/src/features/bag/PictureSentence.tsx (new), apps/mobile/src/features/index.ts, packages/i18n/src/en/bag.ts, packages/i18n/src/es/bag.ts, apps/mobile/test/features/bag.test.ts (new), e2e/bag.spec.ts (new), apps/mobile/src/ui/keyboard.ts, apps/mobile/src/ui/index.ts]
verify: npx vitest run --project mobile features/bag && npm run e2e -- bag
parts: [screens/bag, texts/bag]
---

## Goal
A cloth bag full of little things. A child picks one up and sees without reading what it does, who loves it, and whether it helps right now. Nothing in here is ever lost by touching it: what makes no sense at the moment
says so in one kind sentence and stays inside.

## Read first
- `docs/guides/ADD_A_SCREEN.md`: section 2 builds a small version of exactly this screen. Take its folder and names, then add what is written here
- `packages/core/src/rules/items.ts` (139 lines): what every thing does and when it is refused. `packages/content/src/items.ts`: the 49 things
- `docs/ENGAGEMENT.md` E1 and E10; `docs/GAME_DESIGN.md` sections 3 ("Six new faces") and 13 ("The two rainy-day shortcuts")

## What is there already
- `player.bag: { [itemId]: count }`, `content.items` in a fixed order. `ItemDef { id, name, plural, description, kind, rarity, effect, icon, dailyCap? }`, `ItemKind` = treat, light, chime, seed, boost, glowup, finder, ride, gate, memory. Named seeds
  lie apart in `player.seedBox: { id, speciesId, meters }[]`
- `run({ type: 'item.use', item, guest? })`. Refusals, in the order in which they are asked: `notEnoughItems` · `dailyCap` (rides and keys share two a day, some others have their own number) · light: `notReady` when the lantern is full ·
  chime, boost, finder, ride, memory: `noOuting`, `sleepy` after sunset · chime of another element, other strength: `busy` · ride and memory: `strollCap` (enough visitors at home today), `notReady` (four are waiting already) · key: `notReady`
  (no walking goal is open) · treat, seed and glowup: `invalid`, they belong to other screens
- **The rules can be asked without doing anything**: `execute(player, command, { now, tz, content })` from `@game/core` is pure. `ok: false` tells the code, and after midnight it is right as well. In a component: `useGame.getState().wouldRefuse(command)` → the code or null
- `rideGuests(content, player, clock, ring)` → the ids of up to three visitors of this day, `ring` = `item.effect.ring`. `player.flags[FREE_RIDE_FLAG]` = the free ride of this week is still in the bag; it is used before a bought one
- Running helpers: `player.chime` `{ until, left?, element? }`, `player.finder` `{ until, left? }`, `player.boosts[]` `{ stat: 'hearts' | 'xp' | 'thread' | 'light', until, left? }`. `left` is there = it rests until the next outing, otherwise it
  runs while `until > now`. `effect.minutes` of the thing = its full length
- `src/fx/reactions.ts` answers `light` and `chime` with sound and flight. **`boost` (blanket, lamp, thimble, looking glass) has no answer at all**: give it one here with `feel.success()`
- `nav` parameter: `bag: { item?: ItemId } | undefined`. The Light in the HUD opens it, and the poster of a festival with `{ item: 'memory-lantern' }`

## Steps
1. `bag: { component: BagScreen, presentation: 'sheet' }`, one line in `features/index.ts`. `<Page title icon="bag" onBack={nav.back} backSign="close" footer={...}>`.
2. **`pockets.ts`**, pure. `pocketsOf(player, content)` → pockets with something inside, in this order, `{ id, things: { key, item?, seed?, count }[] }`:

   | Pocket | Kinds | Icon |
   |---|---|---|
   | `lantern` | light | `lantern` |
   | `walk` | chime, boost, finder | `steps` |
   | `rainy` | ride, gate, memory | `umbrella` |
   | `treats` | treat | `treats` |
   | `seeds` | seed, and everything in `seedBox` | `pot` |
   | `keepsakes` | glowup | `star-button` |

   Written as `Record<ItemKind, PocketId>`, so that a new kind does not compile without a pocket. Ids that this version does not know are left out.
3. **`use.ts`**, pure. `stepFor(player, content, item, clock)`:
   - treat → `{ do: 'feed', uid }`: somebody who loves it (`species.treat === item.id`), of these the buddy, then the team in its order, then the newest; when nobody loves it the same order over all. No friend at all → `{ do: 'wait', why: 'nobody' }`
   - seed → `{ do: 'plant' }`; keepsake → `{ do: 'visit', uid }` for the first own friend with `glowUp?.item === item.id`, else `{ do: 'wait', why: 'keepsake' }`
   - ride → `{ do: 'choose', guests }`, key → `{ do: 'ask', metres }` (the sum of `targetOf` of the open walking goals of `currentStage`), everything else → `{ do: 'use' }`, but **only when the dry run says `ok`**
   - otherwise `{ do: 'wait', why }`: `noOuting` → `walk`, `notReady` → `full` for light, `gate` for the key, `visitors` for ride and memory, `busy` → `running`, `dailyCap` → `today`, `strollCap` → `sofa`, `sleepy` → `sleepy`
   - `runningOf(player, content, now)` → `{ item, share, resting }[]`; `share` = what is left of `effect.minutes`, at most 1
4. **The bag**: running helpers first, each a `ProgressRibbon` with its picture and **no number**; resting ones say *"goes on with your next walk"*. Then one `Card look="felt"` per pocket with picture and word, inside round plates of 60 points (four side by
   side on 320 points): icon, count in the corner, `common.timesItem` as label. Touch = choose. At the beginning `params?.item` is chosen, else the first thing whose step is `use`, else the first of all.
5. **The chosen thing** lies in the `footer`: picture 64, name, the **picture sentence**, `description`, and one big button or the reason. Picture sentences, made of `Icon`, `ElementBadge` and small `Portrait`s:
   light = `light` and *"+5"* · chime = `steps`, then `brumigo` or the badge of its element · boost = `heart`, `star` or `thread` twice · finder = `sign-eye`, `brumigo` · ride = `cloud`, `brumigo` · memory = `calendar`, `brumigo` · key = `steps`,
   `sign-check` · treat = up to three own friends who love it, each with a heart · seed = `pot`, `t.distance(meters)` · keepsake = the friend who needs it, `glow-up`
6. **Buttons**: *Use* (`use`), *"Feed Snoozle"* → `nav.push('creature', { uid })`, *Plant* → `nav.reset('garden')`, *"Show it to Mudumpling"* → `creature`, *"Who shall come?"*, *"Open the gate"*. A target that `nav.has` does not know: no button.
   Reasons are own sentences in `bag.why.*` (*"Your lantern is full to the brim. Keep it for later."*), only `today`, `sofa` and `sleepy` use `common.error.dailyCap`, `.strollCap`, `.sleepy`. `walk` and `visitors` have the button
   `common.button.letsGo` → `nav.reset('globe')`.
7. **`Guests.tsx`**, `nav.tray(Guests, { item })` (T-028): the visitors as three cards with their **true picture and name** (`Portrait look="friend"`, also when they are new), a heart for an old friend, `common.count.pages` for a new page. Touch chooses, then *"Invite Duvetta"* → `item.use` with
   `guest` → `nav.reset('globe')`, where the visitor is waiting. With the free ride: *"This one is a gift of the week."*
8. **Lantern Key**: `ask({ icon: 'lantern-key', title, text, no: true })`, *"It opens this gate as if you had walked {distance}. The metres count nowhere else."* Memory Lantern: afterwards `nav.reset('globe')` as well.
9. After light, chime, boost and finder the bag stays open. For light the footer shows the lantern as `ProgressRibbon` (`player.light.current` of `lightCap(player, now)`, `common.progress`). Was it the last one, the neighbour is chosen.
10. **Empty bag:** `EmptyState` with *"Wishing wells like to fill it."* and `letsGo`.
11. Tests. Unit: every item of `content` lies in exactly one pocket; an unknown id; `stepFor` for all 49 things in four states (no outing, outing, sunset, everything running), and that each `use` and each guest is accepted by `execute`; the treat
    goes to the right friend; a chime at rest. e2e with `at: '2026-05-25T15:00'`: empty; all 49 things on `small`, `phone`, `tablet`; jar with a full and with a half lantern; chime without and with an outing; second visitor chosen, then
    `state().player.personal`; key with and without an open gate; opened with `{ item: 'memory-lantern' }`; three uses, then *enough for today*.

## Easy to get wrong
- A plate never uses anything: first touch = look, the button = do. Small children touch everything
- Ask `stepFor` again when the button is pressed. A minute later it can be midnight or sunset, and `ok: false` of `run` still needs its sentence
- `rideGuests` and the time: calculate with `useMemo` over `player` and the minute, not in every render
- No digits and no "only" at running helpers, no sound when one ends. What runs out was fun, not a loss
- **Never a way to the stall or the family store in here**, also not for something that is gone or refused today. A visitor who can be bought is always shown before (E1)
- `glowup` means keepsake here, not the act: it is given by the page of the friend (T-041)
- The sheet lies over any screen. `nav.reset` closes it together with everything above the big places, `nav.push` lies on top of it

## Done when
- [x] A child who cannot read finds out what a wind chime, a treat and a keepsake are for (picture sentences looked at in the pictures of the test)
- [x] No button is ever refused right after it was offered (unit test over all things and states)
- [x] Every reason was seen in both languages, all 49 things fit on `small` without a cut name
- [x] `npm run check` is green

## Where it stands
Finished and looked at by a second pair of eyes. **Only one box is open, and nothing in the bag holds it up:** `npm run check` is red because of two tests that name files of other tasks (30 December, 05:26 UTC):
`rules.test.ts` → `creature/CreatureScreen.tsx` (T-041) and `wardrobe/WardrobeScreen.tsx` (T-045) read the time of the phone; `check-privacy.test.ts` → `festival/FestivalScreen.tsx` and `festival/use-fetching.ts` (T-053) call the network
without `services.net`. **The very next step:** when these are green, run `npm run check`, tick the box, `node tools/tasks.mjs done T-044`. The last whole run of `e2e/bag.spec.ts`: 16 of 17 green, and the one with the key alone afterwards, because a note lay on the close button in its picture and the test did not wait for it (T-183).

- **Looked at by 2026-12-30-a:** played as a small child who drums (also 240 touches anywhere: four things used, none by a plate), a grandmother with large letters, the left hand, and a Spanish family without network; names and order for a screen reader were read as a list. Repaired, the first four with a test, the last two only seen:
  - three helpers and more hid all pockets of a small phone: now they are one row of badges
  - with the largest letters on a small phone no pocket was left: now one text instead of two. The browser does not know the letter size of a phone, so the test uses a lower window instead: look at it on a real phone
  - a full bag that is opened for one thing (poster of a festival) scrolls to its plate
  - with "read aloud" the bag was silent until the first touch, and so were the visitors: now both speak, and a touch on the thing, on the reason or on a helper says it again, for everybody
  - the number lay on the spool of the lantern ribbon: it stands beside it, on a small phone the ribbon is enough
  - one thing is called "Wind Chime" for the ear and not "1 x Wind Chime"; the Spanish pocket is "Semillas", because the long name shrank
- **Works:** six pockets, the chosen thing with its picture sentence, *Use*, *Feed*, *Plant*, *Show it to*, the three visitors of a Cloud Ride, the question before a Lantern Key, the Memory Lantern from a poster, helpers at work and at rest,
  ten reasons to wait, the empty bag.
- **Other than in the task:** the free ride is called "a present", because the word list refuses "of the week". The count is in the corner only when there is more than one. On narrow phones the visitors lie below each other. All reasons are in the journal.
- **In `fx/reactions.ts`:** `chime` says nothing while the bag is open (`unless(s, 'bag', ...)`), because the note lay on the close button and the bag says it itself.
- **`e2e -- bag`** needs five minutes here when the computer is free, and about fifteen on a machine of GitHub.
- **Notes on the close button** of a full bag on a small phone are a matter of the shell: T-183.
- **Only in the browser until now:** the real letters of a phone and its screen reader are part of T-005 and T-261.

**Checked by the lead, 06:12 UTC:** types of all twelve packages, recipes, content and backlog are green, and all 5,609 unit tests (four were red in the first run because files were just being changed, and green a minute later). `biome` complains about the formatting of three files that others are writing at this moment
(`packages/content/test/never-again.test.ts`, `packages/content/test/words.test.ts`, `tools/test/promises.test.ts`), about nothing of this task.
