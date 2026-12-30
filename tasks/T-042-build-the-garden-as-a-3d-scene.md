---
id: T-042
title: Build the garden as a living 3D scene
phase: 1
tier: opus
size: L
area: app
status: taken
since: 2026-12-29 23:02
by: 2026-12-29-a
needs: [T-021]
files: [apps/mobile/src/contracts/stage.ts, apps/mobile/src/stage/Root.tsx, apps/mobile/src/stage/scenes/GardenScene.tsx (new), apps/mobile/src/stage/scenes/GardenFriends.tsx (new), apps/mobile/src/stage/scenes/GardenFriend.tsx (new), apps/mobile/src/stage/scenes/GardenPots.tsx (new), apps/mobile/src/stage/scenes/GardenLights.tsx (new), apps/mobile/src/stage/scenes/garden-places.ts (new), apps/mobile/src/stage/scenes/garden-guests.ts (new), apps/mobile/src/stage/scenes/garden-life.ts (new), apps/mobile/src/stage/scenes/garden-ways.ts (new), apps/mobile/src/stage/scenes/garden-mood.ts (new), apps/mobile/src/stage/scenes/garden-butterflies.ts (new), apps/mobile/src/stage/scenes/Butterflies.tsx (new), apps/mobile/src/stage/scenes/colours.ts, apps/mobile/src/stage/scenes/garden-view.ts (new), apps/mobile/src/stage/scenes/use-garden-view.ts (new), apps/mobile/src/stage/scenes/use-daytime.ts (new), apps/mobile/src/stage/clay/garden.ts (new), apps/mobile/src/stage/clay/meadow.ts (new), apps/mobile/src/stage/clay/camp.ts, apps/mobile/src/stage/clay/hills.ts, apps/mobile/src/stage/clay/kit.ts, apps/mobile/src/stage/look/sprites.ts, apps/mobile/src/stage/director.ts, apps/mobile/src/stage/targets.ts, apps/mobile/src/stage/camera/rig.ts, apps/mobile/src/stage/scenes/use-shot.ts, apps/mobile/test/stage/rig.test.ts (new), apps/mobile/src/stage/effects/Effects.tsx, apps/mobile/src/stage/effects/stream.ts (new), apps/mobile/test/stage/stream.test.ts (new), apps/mobile/src/stage/actors/Model.tsx, apps/mobile/src/stage/actors/Body.tsx, apps/mobile/src/stage/files/models.ts, apps/mobile/src/stage/files/made.ts, apps/mobile/src/stage/look/sprite-materials.ts, apps/mobile/src/stage/scenes/Scenery.tsx, apps/mobile/src/services/assets/packs.ts, apps/mobile/src/stage/globe/MapLayer.tsx, apps/mobile/src/contracts/services.ts, apps/mobile/src/stage/use-bounce.ts (new), apps/mobile/src/stage/moves.ts (new), apps/mobile/test/stage/moves.test.ts (new), apps/mobile/src/debug/controls.ts, apps/mobile/test/stage/garden.test.ts (new), apps/mobile/test/stage/solid.ts (new), apps/mobile/test/stage/kit.test.ts, apps/mobile/test/stage/director.test.ts, e2e/stage.spec.ts, apps/mobile/src/stage/hooks.ts, apps/mobile/src/stage/index.ts, apps/mobile/src/features/garden/PotChips.tsx, docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project mobile stage/garden && npm run e2e -- stage -g garden
parts: [scenes/garden]
---

## Goal
A meadow where everybody lives who was ever helped. Whoever opens it should smile before touching anything: friends walk about, nap, visit each other; dream pots grow in front; behind them stand Nana's stall, a coat
stand and the photo spot. The scene only shows and tells what was touched. All buttons and texts belong to the screen (T-043), which can be built at the same time.

## Read first
- `apps/mobile/src/stage/scenes/CampfireScene.tsx` and `camp-ring.ts`: the closest relative of this scene (own furniture, `ideas` of the friends, places in a pure module). Then `GlowupScene.tsx` (timeline, ramps)
- `apps/mobile/src/contracts/stage.ts`; `apps/mobile/src/stage/Root.tsx`: `StageSet`; `apps/mobile/src/stage/quality.ts`; `apps/mobile/src/stage/targets.ts`; `apps/mobile/src/stage/scenes/use-shot.ts`
- `apps/mobile/src/stage/clay/kit.ts` from `Modeller` on, and `clay/camp.ts` as example for furniture made of clay

## What is there already
- Contract: `{ kind: 'garden'; focus?: string }`, and `StageTap` with `{ on: 'pot'; id: number }`, `{ on: 'creature'; key }`, `{ on: 'ground'; pos }`. `Root.tsx` has no `case 'garden'` yet and shows nothing
- **Reading the player:** scenes may use `useGame` (`CampfireScene` does): `creatures` {uid: `{ speciesId, prismatic, size, metAt, favourite?, origin }`}, `team`, `buddy`, `realm`, and `pots: { id, seed: null | { walked, meters, … } }[]`
  (one to four; ready when `walked >= meters`). Never write anything
- `Figure { creature, height, at: { x, z, yaw }, from?, speed?, clip?, waits?, tap? }` walks to a new `at`, hops when touched and reports `{ on: 'creature', key }` by itself. `castMember(key)?.pilot.go({ x, z, yaw })` sends it somewhere
  without React, `.actor()` has `once(clip)`, `hop()`, `set(clip)`, `trick(id)`, `hearts()`. Height = `0.62 * stageHeight(creature)`. While a model is missing an egg stands there, and `Creature.tsx` loads the pack
- `Thing { id, at, yaw, height }` places a model of the core pack: `dream-pot-empty`, `dream-pot-sprout`, `dream-pot-bloom` (heights 0.61, 0.80, 1.10 give the same pot of 0.62 m), `coat-stand` (1.75), `garden-lamp`, `garden-fence`,
  `garden-bench`, `picnic-basket`, `signpost`. All are built and on every phone; front = towards the viewer at `yaw: 0`
- `useTarget(() => ({ at, radius, tap, onTap }))` makes something touchable, `useGround((at) => tap)` the bare ground. A finger is never smaller than 22 points
- `Weather`, `miniature(theme, name, { dim, clear })`, `Island { theme, id, shape: { radius, flat }, horizon }`, `Scenery { realm, layout: 'garden' }` (nine things 6.6 to 8 m away, the front stays free), `Air`, `GroundRing`, `burst({ recipe: POOF, at,
  height })`, `useShot`, `useFit`, `rig.allow(limits)`, `useQuality()`, `useCalm()`, `createSpring`, `createRamp`, `seeded(text)`. `bunting(from, to, colours)` and `lightString(...)` in `clay/camp.ts`
- The director closes the curtain only for another `kind`: a new `focus`, a new friend or a watered pot changes inside the open scene

## Steps
1. **Contract:** `| { on: 'door'; to: 'shop' | 'wardrobe' | 'photo' }` in `StageTap`, if T-043 has not added it yet, and the comment of `focus`: *uid of a friend, or `pot-<id>`: the camera goes there*. `case 'garden'` in `Root.tsx`.
2. **`garden-places.ts`**, pure, in metres (x right, z towards the viewer). These numbers were calculated with the camera of step 5 for all four sizes of `e2e/support/game.ts`, but nobody has seen them as a picture yet. Look first, then move them:
   - Pots: `z = 1.7`, `x = i - (n - 1) / 2` for `n` pots, so that one to four stand in the middle
   - 25 spots for friends, `z: x…` → `0.55: 0, ±0.95, ±1.85` · `-0.3: ±0.48, ±1.42` · `-1.1: 0, ±0.95, ±1.9` · `-1.9: ±0.48, ±1.42, ±2.3` · `-2.65: 0, ±0.95, ±1.95`, each with a small turn of its own towards the middle
   - Doors behind everybody: stall `[-1.35, 0, -3.5]` (about 2 m tall), coat stand `[0.45, 0, -3.9]`, photo spot `[1.75, 0, -3.2]` (1.6 m)
   - `placesFor(uids: readonly string[]): Map<string, Pose2>`: first wish `hash32('garden', uid) % 25`, the next free one when it is taken, in the given order. A friend keeps its place when others come or go
3. **`garden-guests.ts`**, pure: `guestsOf(player, count, day, focus?)` → uids: the focused one, buddy, team, favourites, the three newest, then the rest by `hash32(day, uid)`. So with many friends everybody has a turn, another one each
   day. `count = quality.lively` (25, 14 or 7), never more than the 25 spots. `day` = `dayKey({ now, tz })` with `services.clock`. Sort the result by `metAt` before `placesFor`, so that a new day moves as few as possible.
4. **`clay/garden.ts`**: `stall(main, trim)`: counter of wood, striped awning, jar with buttons, a big sewing button as sign; `photoSpot(main)`: a wooden frame on two posts with a bunting, wide enough for three friends. Round, soft, at most 4,000
   triangles each. The wardrobe is `coat-stand`. Use the accent of the globe and put it into the `name` of `Made`, because the name stands for the content.
5. **Camera:** `useShot({ target: [0, 0.35, -0.75], yaw: 0, pitch: 24, distance: useFit(4.6, 5.2, 42, 0.96), fov: 42 }, { yaw: 60, pitch: [10, 50], zoom: [0.35, 1.15] })`. With `focus`: target = its place at two thirds of its height, pitch 12,
   `useFit(2, 1.7, 42, 0.8)`, and `rig.allow` again with narrower limits. No panning: drag turns, pinch comes closer. Fog begins behind the doors: `clear` = distance + 5.
6. **Light** by `daypart` of the real clock, asked again every minute: dawn and day as they are, `dusk` dim 0.35 with the lamps on, `night` dim 0.8 with stars, `Air kind="fireflies"` and most friends asleep. Friends with `daypart: 'night'` in their
   species do it the other way round: awake at night, naps by day. `Island` `{ radius: 10, flat: 6 }`, `Scenery` of `player.realm`, two `garden-lamp`s and a low `garden-fence` between the doors.
7. **Life**, one loop as in `CampfireScene`: every 1.2 to 3 s one of them has an idea: hop, `happy`, `wave`, look at a neighbour (`talk` for both), nap for 20 s, stroll to a free spot nearby and stay there. At most three walk at once, nobody through
   a pot, nobody to a place that is wanted. The buddy comes to the front now and then. Calm mode: nobody walks or hops by itself, they breathe and look.
8. **Pots:** three models by state, sprout from 0.8 to 1 of its size with `walked / meters`. Planted while you watch: `POOF` and the sprout pops up. Ready: bloom with a `GroundRing` in honey and a small wobble every few seconds, for as long as it
   takes. Touch → `{ on: 'pot', id }` with a bounce (`use-bounce.ts`: take the spring of `useBounce` in `globe/Landmarks.tsx`; leave that file alone, T-031 works in it).
9. **Hatched while you watch:** a uid that was not there a moment ago and a pot that has just become empty belong together: the friend comes `from` the pot with a burst in its `species.tint` and walks to its place. Other new friends walk in
   from the side. Somebody who was let go walks out and fades, never a pop.
10. **Doors and ground:** `{ on: 'door', to }` for the three, each with a bounce; bare ground → `{ on: 'ground', pos }`, so that the screen can end the focus.
11. **Speed:** only the six friends at the front have `waits`; the others appear with a soft `createRamp` when they are there. `quality.level === 'low'`: seven friends, no lamps with light, half of the scenery. Nothing is measured or built per frame.
12. Tests. Unit: no two on one spot for 1 to 25 friends, nobody closer than 0.7 m to a pot or a door, places stay when a friend is added or let go, `guestsOf` with one friend, 300 friends, two days, a focus; every pot, spot and door lies inside
    the free picture of all four sizes (`fitDistance`, `poseOf`, `project` from `camera/shots.ts`, margins top 127, bottom 196); both clay models are closed (see `kit.test.ts`) and small enough. `e2e/stage.spec.ts`: one test `garden` with
    twelve friends and three pots (empty, sprout, ready), pictures `garden-day`, `garden-night` (`at: '2026-05-25T21:00'`), `garden-focus`, `garden-first` (nobody but the first friend), all with `stage: true`.
13. Guide (`docs/guides/ADD_A_SCREEN.md`), section 8, table of scenes: the row `garden` gets its fields (`focus?`) and its taps (creature, pot, door, ground).

## Easy to get wrong
- **A mystery seed never tells who is inside**: `seed.speciesId` is in the state already. No colour, no shape, no name of it in the scene when `seed.pool.length > 1`
- Nobody is sad, hungry or alone, also after 30 days: no state of the garden depends on the last visit. A pot does not dry out
- The hash decides, not `Math.random()`: opening the garden twice shows the same meadow, and pictures of tests stay the same
- Selecting `Object.values(...)` in `useGame` makes React stop: select `player`, then `useMemo`
- Festival friends have no globe (`FESTIVAL_REALM`): their pack is `species.eventId`. The figure looks after that; do not look for a realm
- Everything also has to look right with one friend, with none at all, with one pot, and while half of the models are still eggs
- `ground` and `pot` touches must work while friends walk: `useTarget` is asked when the finger comes down, so return the place of now

## Done when
- [x] The four pictures were looked at on `phone`, `small` and `tablet`: everybody inside, nothing cut, pots and doors can be told apart at a glance
- [x] Touching friend, pot, door and ground reports the right `StageTap` (unit test of the targets or e2e with `stage: true` and a click on the canvas)
- [x] `g.quality('low')`, `calmMotion` and a garden with 300 friends were tried in `npm run dev` with this scene (`__game.scene({ kind: 'garden' })`)
- [x] `npm run check` is green (09:53 UTC, in one run), `npm run status` counts all scenes

## Where it stands
**In a few lines** (30 December): the garden lives, with everything from *Steps*. It was seen by day and at night, on phone, small and tablet, with nobody, one, twelve and 300 friends, in the browser and in the real Android and iPhone apps, and played with a finger. Somebody who
did not build it attacked and repaired it (*Looked at by fresh eyes*). `npm run check` ended with 0 in one piece at 09:53 UTC: 347 files, 6,292 unit tests. What only a phone in a hand can say belongs to T-105, which measures the garden: how many pictures per second it paints with 14 friends.

**Asked for by `everybody` (T-104, 30 December), done at 06:18 UTC:** calm mode had a camera that cuts and shakes nothing, but glided as quickly as without it. Now the way of the camera takes twice as long there, in every set that uses `useShot`, and whoever is touched or stands in a warm
wind swings less than half as far, pots and doors of the garden, too. All numbers for both moods are in `stage/moves.ts`, `moves.test.ts` holds them. Seen at 06:57 in the browser with calm mode: the garden, half of the way to a friend, and its face at the end. A flight there takes 2.3 instead of 1.1
seconds (computed). Whether that feels calm only somebody with a phone in the hand can say.

**Works, seen in pictures:** twelve friends by day (phone, small, tablet) and at night (phone, small, tablet), one friend (phone, small, tablet), dusk, 300 friends with four pots, also with low quality and in calm mode, planting and hatching while somebody looks, a new friend who walks in from
the side, somebody who was let go and walks out, close-ups of friends and pots, the gardens of all eight globes, friends who are still eggs, letters that rise from every sleeper. Meadow, fence, hills, things of the globe, stall, wardrobe, photo spot, string of lights, mushrooms that shine in the evening, picnic quilt, butterflies; pots empty, growing,
ready. In calm mode nobody moved a single point in 8 seconds (measured with `__game.touchables()`).
**Works in unit tests** (`test/stage/garden.test.ts`, 42 tests; `rig.test.ts`, `moves.test.ts`, `stream.test.ts`): places, guests, five minutes of daily life for four families, camera on four screens, close-up of every size of friend at every place, furniture closed
and small, lawn green in every globe by day and at night.
**Works in the browser with a real finger:** two friends, three pots, three doors and the grass, with their sounds (`-g answers`, 09:18 UTC); a turned garden that comes back, with the small buttons of T-043 (`-g turned`, 10:02); a garden in which somebody stays until the
night (`-g until`, 09:11) and until the day after (`-g after`, 09:14).
**The final pictures** (30 December, played once more after everything else had changed around them: day 09:56, close-up 09:59, turned 10:02, night 10:05 UTC): their pictures were looked at on phone, small and tablet (each test needs up to 170 s without a graphics card).
**Under the real screen** (T-043, looked at on a phone at 05:19 and 05:28): the small buttons lie right below their pots, a friend who is touched stands free between the numbers at the top and its card, and whoever hatches laughs in its own pot above the card, then goes
back to the others.
**On real phones** (pictures of `npm run look`, taken for T-224 and T-261): in the iPhone app the garden is the same picture as in the browser, with light, shadows, butterflies and everybody in their place (04:54 UTC). In the Android app the whole screen stands where it should (08:10), and so do the
friends (08:30 and 09:08, judged in T-261). The Android picture of 04:32 was taken from the wrong place, which T-261 has repaired.
**`npm run check` in one piece** needed three runs, and what was red had nothing to do with the garden: a test that compares two times (`apps/server/test/lib.test.ts`) measured only five rounds on a busy machine, now it goes on until it is sure; `apps/mobile/test/secure.test.ts` did not know the
first native module of our own (T-205, 09:28), one line pretends an iPhone without it.

**Looked at by fresh eyes** (30 December, from 07:00 UTC): somebody who did not build it read every line, played the real screen in the browser and repaired what was wrong. Each repair has a test:
- *The camera comes back by itself* (`returns` in `Limits`, `rig.ts`): after a drag the small buttons lay up to 227 points beside their pots, and stayed there for ever. Eight seconds without a finger (a chat of two friends, on which somebody has
  zoomed in, takes seven), then it turns back slowly. Only a set that asks for it does that; the close-up does not, there nothing lies on the picture. Until then the small buttons are gone (`useTurned` in `stage/hooks.ts`, `PotChips.tsx` of T-043): "380 m" lay on
  the bare grass. The pots can be touched meanwhile
- *Every friend is seen from a side of its own*: the turn of a finger at friend A was still in the picture of friend B, and between two friends the camera started for the whole meadow for a moment
- *Nobody steps between our eyes and the friend that we look at* (`SIGHT` in `garden-life.ts`): strollers kept away from the friend, not from the line to the camera. In 26 of 540 looks somebody hid more than a third of a face, now in 1 of 1,080
- *Friends, pots and doors are heard* (`useAnswers`): with 3D a touch made neither a sound nor a tick, without 3D it did. Where texts are read aloud a friend only ticks like a button: its voice (up to 1.3 s) would lie on its name
- *Whoever this version of the game does not know is not shown* (`knownOf`), as in the list of everybody: an egg stood there that nobody could visit
- *Midnight sends nobody away* (`useDayOfVisit`): the guests of the next day came in the middle of a visit, as soon as a family has more friends than places. A new day begins when somebody comes back: a phone may keep the garden open for a week
- *Lawn and hills change their clothes when night falls* (`Ground`): a garden that was open since the afternoon kept brown hills under a blue moon. The old ones stay until the new ones are loaded, so nobody ever stands in the air. A phone that is
  taken out of the pocket asks the clock at once
- *No small thing is cut in half by the edge of the picture*: both groups of mushrooms at the front were, on every screen

**Seen on GitHub** (01:13 UTC, commit `d0b84dd`): "garden by day" did everything right until its very last line, the touch on the bare ground. Nobody ever stands in front of the pots, so it was not a friend: on a slow computer the answer of a
touch comes later than the next question. The touches have a test of their own now: it touches everything, waits until the stage has told about all of it, and compares the whole list.

How it is put together: `garden-places.ts` (where), `garden-ways.ts` (how to get there), `garden-guests.ts` (who), `garden-life.ts` (what they do), `garden-view.ts` (where the camera stands), `garden-mood.ts` (light),
`garden-butterflies.ts` are pure; `GardenScene.tsx`,
`GardenFriends.tsx`, `GardenFriend.tsx`, `GardenPots.tsx`, `GardenLights.tsx`, `Butterflies.tsx` only carry out.

Decisions, each with its reason:
- *Meadow of its own* (`clay/meadow.ts`) instead of the plain `Island`: a garden should be green, but the ground of the first globe is beige. The lawn takes a tenth of its colour from the globe: with a fifth it was khaki in
  the red light of the fair
- *Rules of the life are pure modules, components only carry them out*: only so a quarter of an hour of a garden can be played in a unit test
- *Friends are 0.74 m tall*, not 0.62: they are the stars of this place, and on a phone they were too small to be recognised
- *20 spots and at most 16 friends at once*, not 25: a few places stay free, otherwise nobody could stroll anywhere, and everybody can be seen
- *The rows depend on the number of pots* (`gardenWith(pots)`): friends stand in the gaps between the pots. A flower of 1.10 m hides whoever stands right behind it, on a small phone even two metres behind it
- *Everybody takes the free place with the most room around it*, not a place by chance: twelve friends stood in one heap, while half of the meadow was empty
- *The camera is computed from the corners of everything* (`wholeGarden`), not from a width and a height: only so all four screens are full and nothing is cut. A tall screen looks more from above. 60 points below the pots stay free for the
  chips of T-043
- *Own clay seedling in the empty pot* instead of `dream-pot-sprout`: that model contains the pot, which would shrink with the plant. The bud is pink for everybody and tells nothing about who is inside
- *Letters "z" rise from sleepers*, and mushrooms shine at night: a child who cannot read sees at once that everybody sleeps, and nobody is in the dark. The letters live 4.5 s and rise slowly: that is calmer, and the engine does not show a particle in
  its very first frame, so on a computer that paints one picture in two seconds short ones are never seen
- *Without a buddy the oldest friend stands in front*: somebody always looks at us
- *A hatched friend stays standing in its pot* as long as we look at it (at least 5 s), and goes home later: this is the moment that everybody waited for, nothing hides it there, and everybody sees where it came from
- *The scene never asks who grows in a pot.* The model may belong to a globe that is not on this phone yet, and then an egg would climb out: the pack keeper of the app (`state/packs.ts`) loads the home of every planted seed, one pack after
  the other, and shows nobody which. The scene did the same a second time for a while, which would have disturbed that order
- *The empty pot waits unseen under the flower*: when the friend climbed out there was no pot for a moment, until its file was loaded, and the friend stood in the air
- *A focus looks for the free side* (`freeView`): up to 48 degrees around the friend, or a little more from above. It tries 36 views with the real projection of the camera and takes the cheapest (`COST`): hidden parts of the friend cost most, then
  others who fill the picture in front of it (a flower pot filled the corner of one picture, a slice of toast the lower half of another: around the buttons one sees it, so all of the visible picture counts), then every degree. Rather aside than from
  above: the friend turns to us anyway, but from above one sees hats and lids instead of faces
- *The camera stands in nobody, and in both lower corners of the picture there is grass* (`ROOM`, `onTheLawn`): with more sides to choose from it once stood in the middle of a flower, and once a picket and the end of the lawn came into the picture
- *Butterflies never look larger than from six metres* (`sizeSeenFrom`): they are large enough to be seen from the other end of the garden, and in the first close-up under the real screen one of them was as large as a face
- *Whoever we look at follows us with its eyes* (`rig.stand`): the camera flies around it, and with the place where the camera was at the beginning the friend looked past us. It also turns to us when a finger turns the picture. All who wave look there, too
- *Walkers take one bend around others, and never cross the way of another walker*. With straight lines two friends walked through each other every few minutes
- *Butterflies*: also a garden with one single friend has something that moves
- *`director.complete()` and `__game.stage(ms, true)`*: the curtain opens after 3.5 s, on a computer without a graphics card half of the models are still on their way then. Pictures for people wait until the last file is there
- *When a pot is added, whoever stood in front stays in front*, and the others walk to one of the nearest new places: nobody crosses the whole meadow because of a purchase
- *At night the lawn and the hills wear blue themselves* (`nightDress`): sand in the light of a blue moon looks like mud
- *Lamps do not shine on lawn and hills* (`lamps={false}` in `Made`): orange light on grass made a khaki stain, just where T-043 lays its buttons. A painted pool of light in the middle does it instead
- *The curtain has the colour of the garden's own haze at this time of the day*: no bright flash before the night
- *All particles come in small portions* (`effects/stream.ts`, with a test that plays the engine): `VROParticleEmitter.cpp` loses one particle of a steady stream in every second, so letters over sleepers (one in 1.2 s) never appeared. It also loses a
  whole burst when the second frame comes later than 0.3 s, which is just what happens when a model arrives in the moment of hatching. `Mist`, the campfire and the fountains use the same module now
- *`__game.touchables()` and `__game.touched()`*: friends walk about, so a test asks where they are on the screen, and what the stage told about the last touch. T-043 can use both
- *Eight browser tests instead of one*: together they need more time than one test may take. Those about touches and time are light: a few friends, low quality, mostly calm mode. Every question to the page waits for the next picture, so the tests ask as little as possible: friends, pots and scene in one go. On a slow or busy computer one size after the other: `E2E_SIZES=tablet npm run e2e -- stage -g garden`.
  Nearly all of the time is the painting without a graphics card (measured with twelve friends: 590 of 600 ms of every frame, and no function of this scene needs more than 0.7 ms of it)
- *The very newest friend comes before all favourites* in `guestsOf`: with more favourites than places, a friend that has just hatched would never have been seen
- *The close-up knows how wide a friend is* (`FoundModel.wide`, from the box that the factory measures): a sofa and a candle both fill the picture. In 2,240 tried
  cases (four screens, one to four pots, 5 to 14 friends of every width) no face is hidden by more than 25 %. While somebody is looked at, nobody strolls closer than 1.45 m, and the buddy does not come to say hello
- *Friends look at each other with half an eye* (`glance`, at most 50 degrees away from us), as on a stage: in the picture of the tablet four of twelve chatted at the same moment, and a slice of toast from the side is a line that nobody recognises
- *Walkers leave more room around wide friends* (`elbowOf`), but never more than 0.42 m: otherwise nobody would get past
- *`potsOnScreen(count, screen, covers)`*: T-043 lays its buttons exactly below the pots. Four pots stand 1 m apart for that, so that four buttons have room side by side on the smallest phone
- *Tests wait only for what is in the picture* (`unseen` in `Model`, `awaited()` in the director): the map of the globe goes on being built behind every scene, so on a slow computer "everything is there" never became true
- *The close-up waits for a moment of the stage after every change of the size*: on another screen the camera finds another free side at once, and the friend turns its head by up to 72 degrees (computed). On a phone that is half a second, here it is five
  slow pictures, and one shot showed it from the side
- *Tests load everybody behind a small picture* (240 x 360 points) and make it big afterwards: a small picture is painted fast, so the models arrive sooner. `g.stage(ms, 1.5)` waits so many seconds of the stage longer, until something goes on
- *When the width of the screen changes the camera is there at once* (`rig.arrive()` in `use-shot.ts`): whoever turns a tablet sees everything laid out anew, a flight on top of that would only confuse. It also saves the browser tests ten seconds
  for every size
- *The front lamp shines also with low quality*, only the one behind is left out: without it the night was dark on just the phones that have the weakest screens
- *A heap of earth with a hollow lies in empty pots and under the seedling*: an empty pot of plain earth looked finished. Now one sees that something belongs in there
- *How many friends can be seen, and who, is decided once per visit*: a phone that finds out while somebody looks that it is slow must not send half of the family away, and neither must midnight

**Seen from outside** (2026-12-30-a, T-176): `look/sprite-materials.ts` has changed. `spriteMaterial` is `null` until the engine has heard of the material (on the iPhone the sheet was faster and stayed grey), `useSprites` draws again by itself when it has.
`GardenLights.tsx` is right as it is: always `sprites && spriteMaterial(...)`, in the component that calls `useSprites`. A test looks after that (`stage/heard`).

**Seen from outside** (2026-12-29-a, lane "little-world", 08:01 UTC): `e2e/stage.spec.ts` took `guestsOf` from the app, which leads to `@game/core`, and so the file did not reach GitHub for half an hour. Repaired at 08:05: the test
compares with a garden that is opened anew on the same day. Whoever writes browser tests runs `node tools/typecheck.mjs e2e`: `tsc -p e2e` alone does not see it (`tools/browser-imports.mjs`).
