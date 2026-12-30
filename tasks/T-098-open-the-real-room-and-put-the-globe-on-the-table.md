---
id: T-098
title: Open the real room from the screens, and put the own globe on the kitchen table
phase: 1
tier: sonnet
size: M
area: app
status: done
needs: [T-097, T-031, T-046]
files: [apps/mobile/src/stage/ar/TableGlobe.tsx (new), apps/mobile/src/stage/ar/*, apps/mobile/src/stage/globe/MapLayer.tsx, apps/mobile/src/stage/globe/Around.tsx, apps/mobile/src/stage/effects/recipes.ts, apps/mobile/src/stage/hooks.ts, apps/mobile/src/stage/actors/cast.ts, apps/mobile/src/stage/actors/Figure.tsx, apps/mobile/src/stage/scenes/EncounterCast.tsx, apps/mobile/src/stage/effects/Glory.tsx, apps/mobile/src/stage/picture.native.ts, apps/mobile/src/services/phone/leftovers.ts, apps/mobile/src/features/globe/*, apps/mobile/src/features/encounter/*, apps/mobile/src/features/photo/*, apps/mobile/src/features/gallery/pages/Room.tsx (new), apps/mobile/test/stage/room.test.ts (new), e2e/room.spec.ts (new), docs/UX_BLUEPRINT.md, docs/COMPLIANCE.md]
verify: npx vitest run --project mobile stage/room && npm run e2e -- room
parts: [room/tabletop]
---

## Goal
T-097 has built the view into the real room, but no family finds it yet. This task makes the doors: from the encounter and from the photo. And it adds the third view: the own neighbourhood as a snow globe
on the kitchen table, with the real streets in it. That is the picture a child shows to its grandparents.

## Read first
- `tasks/T-097-build-the-view-into-the-real-room.md`, above all *Where it stands*, and `apps/mobile/src/stage/ar/useRealRoom.ts`
- `apps/mobile/src/stage/globe/MapLayer.tsx` (`Layer`, `Piece`) and `Around.tsx` (`SnowGlobe`)
- The screens: `apps/mobile/src/features/globe`, `encounter`, and the folder with `photo` (`grep -rn "photo:" apps/mobile/src/features/*/index.ts`)
- `docs/UX_BLUEPRINT.md` sections 4, 6 and 8; `docs/ENGAGEMENT.md` section 2

## What is there already
- `useRealRoom(mode: ArMode | null)` → `{ can, open, hint, enter(), leave() }`. `enter()` asks everything by itself (stand still, camera, Google's notice, the safety sentences) and answers false when it did not open. It closes by itself
  when the screen goes, another page lies above, the app goes to the background or somebody walks. `<RoomSigns room={room} />` = what Wick says about the floor, and *Close the camera*. `useRoomSupport()` = this phone can do it at all
- Words in `packages/i18n/src/en/ar.ts`: `button.enter`, `button.room`, `button.table`, `button.leave`, `sign.table`, `sign.snow`. Icons `room`, `table`, `camera`
- `mapWork` in `globe/MapLayer.tsx` builds the map in small pieces and keeps it while other scenes are shown: `.show({ map, theme, props }, pos)`, `.step(ms)` does work for so long, `.store` with `{ key, pieces, props, near, complete }`, `near` =
  enough to look at. `useMap()` = the map of the player, or an invented meadow before a grown-up has placed the globe. `themeOf(realm)`, `realmOf(realm)?.props` in `scenes/colours.ts`
- `Piece({ piece, visible })` shows one piece in true metres around the middle of the globe. It is not exported yet
- `SnowGlobe({ radiusM, accent })` = glass, foot and a table. Its unit is the radius of the glass, `glassOf(radiusM)` of `globe/view.ts` in metres; the middle of the glass lies 0.62 of that unit above the table. Only visible for `useFar()`
- `playerSpot()` (`globe/Walkers.tsx`) = `{ x, z, yaw }` of the player, `heightAt(map, { x, y: -z })` of `@game/globe` = height of the ground there
- `stage.snapshot()` answers with a picture or null, `forgetPicture()` throws it away (the finished picture with its frame is a second file: call `forget()` of the photo screen, T-046, which discards both), `services.device.saveImage(uri)` saves it
- Tests: `g.room({ support: 'full' })`, `g.call('snoozle')` lets somebody come by, `g.befriend('snoozle')` makes a friend, `game.open({ stage: true })`

## Steps
1. **`TableGlobe.tsx`** and `case 'tabletop':` in `RoomScene.tsx`. Pure part in `floor.ts` with tests: `tableFor(planes, camera)` = a flat surface of at least 0.4 x 0.4 m in 0.5 to 2 m; a table (30 cm or more above the lowest surface) is
   taken first, but the carpet is fine as well. While searching the sign is `ar.sign.table`.
2. **The globe**, 0.4 m wide: glass radius 0.2, its middle 0.124 m above the table.
   - One node with `scale={0.2 / glassOf(map.radiusM)}` on all axes for the `pieces` (export `Piece`), **as a prop**: `size()` in `place.ts` ignores steps below 0.0004, and this number is smaller
   - `SnowGlobe` gets `table?: boolean` (default true) and `always?: boolean`: here without its table and always visible, in a node with scale `0.2 / glassOf(map.radiusM)` too. Shadow of the foot on an `arShadowReceiver`
   - The layer of the normal stage is not there, so nobody builds the map: `mapWork.show(...)` like in `Layer`, and `mapWork.step(3)` in every frame. A loading mark of `director.loading()` until `mapWork.store` says `near`
   - One small warm light where the player is (`playerSpot()`, `heightAt`), so that a child finds its own street. No name, no arrow, no other people, no creatures: they would be dots
   - Windows: `paint('lamp', 'stage_lamp', [0.6, 0, 0, 0])` in a bright room, 1 in a dark one
3. **Snow.** An invisible body on the glass (material `touch` of T-097) with `onClick`: three seconds of snow inside of the glass, new recipe `SNOW` in `effects/recipes.ts` with the sprites `dot` and `flake` (`burst` with `height: 0.3`), and
   `feel.open()` of `ui/index.ts`. After the globe stands there, `ar.sign.snow` is said once. Nothing else happens: no reward, no counter.
4. **Door on the globe.** `useRealRoom({ mode: 'tabletop' })`. `IconButton icon="table" label={t('ar.button.table')}` at the edge with the other round buttons, only when `room.can` **and** where *Start our walk* stands: the kitchen table is at
   home, and the button is not there on a walk, at night (`quietHours`) or after a full day (`sleepy`). While it is open the screen shows only `RoomSigns`. The blueprint knows no way to this view: add this one to its section 4.
5. **Door in the encounter.** `useRealRoom(encounter ? { mode: 'encounter', creature, mist, charm } : null)` with exactly the values that the screen gives to its stage scene. `IconButton icon="room" label={t('ar.button.enter')}` in the upper
   corner opposite of *Later*, from the first beat to the ribbon, only when `room.can`. Everything else of the screen stays as it is: faces, charms, games, ribbon and card lie in front of the room instead of the picture. The room stays
   open until the end, also through the true colours, because a change of the picture would break the best moment. Closing it is possible in every beat. While it is open the button is gone and `RoomSigns` stands below the header.
6. **Door in the photo.** A `Segmented` with `ar.button.room` and the globe that is there already, only when `room.can`. `useRealRoom({ mode: 'photo', creatures })`. With `uids` in the parameters (the page of a friend, T-041) the real room is
   **chosen, but not open**: nothing asks for the camera before a finger has touched a button. Shutter, preview, frame and the question for the grown-up stay those of the screen. `forgetPicture()` when the preview is thrown away, after saving
   and when the screen closes.
7. **Android's back button** closes the room first. A screen has only one guard, so it is part of the one that is there: `useLeaveGuard(room.open ? () => { room.leave(); return false; } : guard)`.
8. **Tests** in `e2e/room.spec.ts`, all with `stage: true` and `g.room({ support: 'full' })` before the screen opens: the way through each door until `room.open` and back; a phone without AR and a phone with the painted sky (`game.open()` without
   `stage`) have none of the three buttons; `settings.arEncounters` off takes away only the one in the encounter; camera refused, and the encounter goes on; back button; a picture is taken, saved after `g.grownUp('yes')` (`g.diary()`) and
   not after `'no'`. Gallery page `room` gets the detail `tabletop`.

## Easy to get wrong
- `snapshot()` answers null while the globe stands on the table (`hooks.ts`): its streets are those around the home, and a picture of them can leave the phone
- No position in a log, a test name or an error text. The lowest surface, the table and the camera are positions too
- The real room is never better than the picture: same rules, same rewards, no extra creature, no hint "try it in your room" (`docs/ENGAGEMENT.md`). A phone without AR never learns that something is missing
- "Together" rules do not change: the room does not count as a walk, metres or a quest
- Two phones around one globe is not part of this (`docs/ROADMAP.md`)
- A big globe has many pieces. If it stutters, leave out what is smaller than a millimetre on the table (`Props`, wells) before you touch the streets
- `mapWork` keeps the map for the normal stage too. Do not call `clear()` when the room closes, or the walk begins with a closed curtain
- Do not open the room by an effect after a restart: `enter()` belongs behind a touch, always

## Done when
- [x] `npm run status -- --details`: `room` 3 of 3
- [x] Unit tests: `tableFor` with table and floor, only a floor, a shelf that is too small, nothing
- [x] All tests of step 8 are green
- [x] Pictures were looked at: globe on the table and on the carpet, snow, encounter in the room from Mist to true colours, three friends, `small` and `phone`, both languages
- [x] G10 and G24 in `docs/COMPLIANCE.md` say what is done and what only a real phone can prove (T-005)
- [ ] `npm run check` is green (for the lead: GitHub runs all its steps every few minutes. Types, biome on the files, the unit tests of `room`, `stage`, `globe`, `photo`, `encounter` and i18n are green)

## Where it stands
**All eight steps are built** (page 2026-12-30-a, 30 December).
- **Globe on the table:** `stage/ar/TableGlobe.tsx`, `tableFor` in `floor.ts`, waiting times in `room.ts`, `SNOW` in `recipes.ts`. The bars of the shell go away while it is there (`nav/ShellBars.tsx`). Door: `features/globe` (`Side`, `useWhyNot`, `GlobeScreen`); on a screen lower than 620 points it stands in the other upper corner, because three round buttons in a row lay on the globe and on the names of those who made the map. Gallery: `room/tabletop`
- **Meeting:** `features/encounter/Meeting.tsx`, `TopRow.tsx`, `use-later.ts` (`away()` = the whole screen, "back" = the camera first)
- **Photo:** `features/photo/PhotoScreen.tsx`. On phones the picture of the room comes from the engine, `stage/picture.native.ts` and `pickUp` in `services/phone/files.ts`
- **Tests:** the last five in `e2e/room.spec.ts` (all 19 of it, and `encounter` and `photo`, green on GitHub), `test/stage/room.test.ts`

**Looked at by 2026-12-30-a** (a second agent, who did not build it). Repaired, each with a test:
- **A photo of the own room could stay on the phone for ever** when the app died before the file of the engine was picked up. `services/phone/leftovers.ts` now empties both places after every start (looked up in the engine 3.6.0). An engine that never answers no longer locks the shutter (`stage/picture.native.ts`, `test/stage/room-picture.test.ts`)
- **No picture of the streets:** `snapshot()` is null for the globe on the screen too, not only on the table (`stage/hooks.ts`, `test/stage/snapshot.test.ts`). And it waits, four seconds at most, until everybody stands there and the curtain is open: when a call closed the camera in the middle of a photo, two of three friends were missing on it
- **Table:** the phone stays bright while everybody bends over it, *Close the camera* takes the place of the shelf and stays there when Wick stops talking, who has no table is led back to the globe (`ar.sign.noTable`), and the light at the own place can be seen by day
- **Meeting:** two Wicks talked at the same time after the floor was found. Now the beat waits, five seconds at most
- **The great moment in the room** (what was seen from outside, below): when its colours are back, the friend floats up to the family in a light of its own (`floatTo` in `ar/floor.ts`, `stage/effects/Glory.tsx`, `floats` in `EncounterCast.tsx`). It is more than twice as large in the picture then, stays above the card, and a warm ring lies on the carpet below it.
  The light measures 1.8 metres for the smallest friend too. In calm mode it does not sway. On 320 x 568 the card still covers it, as on the stage: there the phone is tilted
- **Photo on 320 x 568:** the two tiles cut the friends in half. There one round button in the upper corner does the same

Played besides in `e2e/room.spec.ts`: a hand that drums on glass, buttons and curtain, a call in the middle of the table and of a photo, a dark room, the largest letters with left hand, big buttons and calm mode on 320 x 568 in Spanish, a grandfather without a table.
All 21 tests of `room` are green in one run on GitHub (12:57 UTC, 45 minutes), `photo` and `encounter` too (38 tests).

**Only a real phone can prove (T-005):** the camera in the picture, whether 1 mm streets flicker on the table, how smooth the globe grows on a slow phone, how soon a table is told from the carpet, how the snow looks with all its flakes (the browser shows ten at once, by calculation a phone shows about a hundred: `SNOW` in `recipes.ts`).
Looked up, so no question any more: `takeScreenshot(name, false)` asks for no permission, and the engine prints its mark only for scenes of its own cloud.

**Seen from outside** (2026-12-30-a, 10:19 UTC), from the pictures `encounter-true-colours`, `true-colours-come` and `encounter-card` in `.shots/room`. The true size of the friend is right and somebody can come closer, but **the great moment gets lost in the room**: the friend is about a seventh of the picture tall, when Wick says that it shines no light can be seen,
and then the card covers it up to the hat. The light grows with the height of the creature (`height` in the room scene). Three ideas: in the room the light has a smallest size of its own, about a metre across and independent of the creature; it comes two hops closer before it happens; the card stays in the lower third until somebody touches it.

**Seen by the lead** (30 December, 12:54 UTC, picture `table-door-large.es.png`): on 320 x 568 with the largest letters the line that names the makers of the map runs right through the three round buttons above the sleeping globe, and nobody can read it there. Nobody needs it there either: what lies under the glass is an invented little world,
and no street of the real map is on the screen. `GlobeScreen.tsx`, `attribution && trouble !== 'tooFast'`: leave the line out as long as the globe is asleep. While somebody walks it stays, because the streets are drawn from that map. One line and one check in `globe.spec.ts`; if this comes too late for you, the lead does it.

**Seen from outside** (2026-12-29-a, T-180, 13:00 UTC). Three single lines wait for whoever holds `stage/globe/MapLayer.tsx`, and that is this task: T-280 believes that it is T-180. (1) `mapWork.step(...)` works 14 ms for every *drawn* picture, so a phone that draws ten pictures a second waits four seconds for its streets; `Math.max(HURRY_MS, (dt * 1000) / 4)` while it hurries gives every phone the same
share of its time (`loop.onFrame` knows `dt`). (2) `Piece` shows the old and the new version of a square together until the new one is ready, both at the same height, and grass and water can flicker in stripes for that moment; the old one could lie a few centimetres lower as soon as a new one is on its way. (3) The line of T-266,
`<ViroNode visible={visible} opacity={piece.glow ? 0.98 : 1}>`, so that lit windows do not shine through roofs. If you do not need the file any more, take it out of `files:` and say so in T-266, then somebody else does all three.
