---
id: T-180
title: Put a little world under the glass, so that everybody wants to hold the globe
phase: 1
tier: opus
size: M
area: app
status: taken
since: 2026-12-30 11:10
by: 2026-12-29-a
needs: [T-029]
files: [apps/mobile/src/stage/globe/Miniature.tsx (new), apps/mobile/src/stage/globe/miniature.ts (new), apps/mobile/src/stage/globe/SmallLife.tsx (new), apps/mobile/src/stage/globe/Shaken.tsx (new), apps/mobile/src/stage/globe/lamp-light.ts (new), apps/mobile/src/stage/globe/RoomLights.tsx (new), apps/mobile/src/stage/globe/AtHome.tsx (new), apps/mobile/src/stage/globe/small-moves.ts (new), apps/mobile/src/stage/globe/flight.ts (new), apps/mobile/src/stage/globe/rising.ts (new), apps/mobile/src/stage/globe/use-globe-view.ts (new), apps/mobile/src/stage/globe/use-unit.ts (new), apps/mobile/src/stage/globe/Veil.tsx (new), apps/mobile/src/stage/clay/little-world.ts (new), apps/mobile/src/stage/clay/outside.ts, apps/mobile/src/stage/OnStage.tsx, packages/globe/src/models/island.ts, packages/globe/test/models.test.ts, packages/globe/test/surface.ts, apps/mobile/src/stage/globe/MapLayer.tsx, apps/mobile/src/stage/globe/GlobeScene.tsx, apps/mobile/src/stage/globe/Around.tsx, apps/mobile/src/stage/globe/Landmarks.tsx, apps/mobile/src/stage/globe/view.ts, apps/mobile/src/stage/place.ts, apps/mobile/src/stage/actors/Figure.tsx, apps/mobile/src/stage/globe/Wild.tsx, apps/mobile/src/stage/look/shaders.ts, apps/mobile/src/stage/look/materials.ts, apps/mobile/src/stage/look/Weather.tsx, apps/mobile/src/stage/camera/rig.ts, apps/mobile/src/stage/camera/now.ts, apps/mobile/src/stage/camera/world.ts, apps/mobile/test/stage/rig.test.ts, apps/mobile/test/stage/miniature.test.ts (new), apps/mobile/test/stage/miniature-flight.test.ts (new), apps/mobile/test/stage/miniature-life.test.ts (new), apps/mobile/test/stage/miniature-view.test.ts (new), e2e/stage.spec.ts, e2e/on-stage.spec.ts, docs/guides/ADD_A_GLOBE.md]
verify: npx vitest run --project mobile stage/miniature && npm run typecheck -- mobile && npm run e2e -- stage -g globe
---

## Goal
The snow globe is the star of this game: it is on the first page of the story, on the main screen of every day, and later in the pictures of the store. From outside there is nothing to see in it. The map is as large as the real
neighbourhood, so from so far away a house is a dot and a tree is a speck, and only the keeper stands there like a giant. After this task a little world lives under the glass: a house with a light in the window, round trees, a path from the
door to the edge, two or three things that exist only in this globe. A child wants to press its nose against it.

## Read first
- `docs/UX_BLUEPRINT.md`, "Globe": *"soft hills, toy houses with lit windows, bright paths"*, and step 4 of the first five minutes
- `apps/mobile/src/stage/globe/GlobeScene.tsx` (`wide` = seen from outside), `Around.tsx` (`SnowGlobe`: unit of its parts = the radius of the glass), `view.ts` (`overviewShot`, `wayBetween`), `camera/world.ts` (`useFar`: true as soon as the camera is far away)
- `apps/mobile/src/stage/scenes/Scenery.tsx` (`Thing`: a model of the factory with its size and its light), `stage/models.ts`, `packages/content/looks/props/*.json` and the field `props` of every globe in `packages/content/src/realms*`
- Who shows it: `features/globe/GlobeScreen.tsx` (asleep), `features/welcome/ShelfStory.tsx` (the story). Neither has to change

## Steps
1. **`miniature.ts`, pure**: `miniatureOf(realm: RealmId): Array<{ model, at: [x, y, z], turn, height }>` in units of the glass radius. One place for home (the biggest, left or right of the middle, its door towards the camera of the first
   picture), five to eight trees in two sizes, a gentle hill behind, the gate at the edge, three things of this globe on places where nothing hides them, one well. Everything stands inside the inner circle, nothing touches the glass or another
   thing: a test looks at all eight globes. The world is seen from all sides, because the globe turns slowly
2. **`Miniature.tsx`**: a round piece of land with a hill, and one bright path from the door through the middle to the gate, both made in code (`clay/`), in the colours of the globe; the models with `Thing`. Lamps and windows glow. Shown while the
   camera is far away; the real map, the keeper and everything else of the walk are invisible then (they are ready, so that the walk begins without waiting)
3. **From one to the other**: the lantern wakes up, the camera flies through the glass, and on the way (`wayBetween`) the little world sinks into the ground while the real streets come out of it. Never both at the same time, no flash. In calm mode: a soft
   fade
4. **It is alive**: a tap on the glass shakes it a little, and flakes, leaves or petals of this globe whirl and settle (`cue: 'shake'`, `Air`). Smoke from the chimney, one lamp that goes on in the evening. Asleep means asleep: soft, slow, a little snoring "z"
   of the house is allowed
5. **Pictures**: all eight globes from outside, by day and in the evening, phone, small and tablet, in the first picture and a quarter turn later. Look at each of them with the eyes of a child of five: is it clear at once what this world is about?

## Easy to get wrong
- The number of triangles: this is the scene on which a phone rests for the longest time. Every model once in memory, no shadow map for more than the little world, `quality('low')` leaves out the flakes and half of the trees
- A new globe is data (`docs/guides/ADD_A_GLOBE.md`): `miniatureOf` takes what it needs from the content, there is no list of eight cases in the code
- The guest without a network sees it on the very first page: it may only use models that travel with the app (T-024 brings the others later), and stands-in until then have to look intended
- The glass of the wardrobe (`useGlass`) stays on top of it

## Done when
- [x] All eight globes look like a place, not like a map, from every side and in both kinds of light
- [x] The way into the walk has no gap, no flash and no moment with two worlds
- [x] It stays fluent: the numbers of the picture per second and triangles before and after stand here
- [ ] Somebody who did not build it has looked at the pictures

**Seen from outside** (2026-12-30-a, T-280, 11:55 UTC). Two things in files of yours, found while the ground of the globes was built, nothing changed there:
- `Piece` in `stage/globe/MapLayer.tsx` shows the old and the new version of a square of the map together until the new one is ready. Both lie at the same height, so grass and water would flicker in stripes for that moment. Such stripes stand in `globe-water` of two of three runs on GitHub (11:09 and 11:50 UTC). The model itself is clean when it is drawn alone, and a run here with four pictures within two minutes had none, only simple squares that were replaced after the first picture. So the cause is concluded, not seen. The old one could stay a few centimetres lower as soon as
  a new one is on its way. With a quilt it happens a little more often: its thread is sewn only within 75 m, so a close square is drawn again after about 50 m
- **A map grows with the number of pictures, not with the time** (second pair of eyes of T-280, 12:10 UTC): `mapWork.step(hurries(seen) ? HURRY_MS : SLICE_MS)` in `MapLayer.tsx` works 14 ms for every drawn picture, and the surroundings need 37 of them. That is half a second on a good phone, four seconds on one that draws ten pictures a
  second, and never on the iPhone simulator of GitHub. `loop.onFrame` knows `dt`: `Math.max(HURRY_MS, dt * 1000 / 4)` while it hurries would give slow phones the same share of their time as quick ones, and nobody sees a stutter behind the curtain. Then `npm run look -- iphone -g "globe-walk"` may show the walk without a line in `debug/controls.ts`
- `stroll` in `e2e/stage.spec.ts` sets a scene that does not know the panels, so the keeper stands behind the card in `globe-walk.en.png`. `g.nav.reset('globe')`, as `goForAWalk` in `debug/parade.ts` does it, shows what a child sees

## Where it stands
**The fresh eyes** (somebody who did not build it, page 2026-12-29-a) are at work since 11:05 UTC, 30 December. Pictures and films of the builder are good; what they found by reading and by counting, and repair now:
1. *Two fingers can come so close that the little world turns into mist* on tablets of 4:3 and on phones that fold (zoom 0.3 is 1.16 to 1.67 radii there, the little world stands whole from 1.7 on). On phones it never happens
2. *Who has pulled the globe close never gets it back*: only turning comes back by itself, closeness and tilt do not (the garden brings both back after 8 seconds)
3. *A second touch lets all flakes in the air vanish* and begins again at the ground
4. `Landmarks.tsx` has a bounce of its own that does not know calm eyes; `stage/use-bounce.ts` does
5. *The shadow of the foot does not begin at the foot*: pale strips on the mat at its lower left, best seen on a tablet in the evening
6. To be filmed: what the glass does when a grown-up changes the size of the globe while everybody looks at it from outside

**Repaired by the fresh eyes** (11:28 UTC, unit tests green, pictures on their way): 1 to 4, each with a test (`stage/rig`, `stage/miniature-view`, `stage/miniature-life`). Decisions:
- *The nearest distance is a number of metres in the limits of the camera* (`nearest` in `camera/rig.ts`, `atTheTable` in `globe/view.ts`) and no larger factor: a phone may still come as close as before, a tablet stops where the little world stands whole. A factor of
  its own for every screen would have to know the panels, too
- *Closeness and tilt come back after 20 seconds*, not after 5 like the turning and not after 8 like in the garden: whoever has pulled the globe close wants to look at something, and nothing on the screen has to fit to the picture here
- *A push makes a cloud of its own, at most three at once* (`pushed`, `inTheAir`): there is always something in the air for somebody who drums, and a slow phone never paints more than 630 flakes
- *No finger moves the camera during the flight* (`STILL` in `use-globe-view.ts`): two fingers pulled it out of the mist in the moment in which it turns, and then everybody sees the turn
- *When the map of the family arrives, the camera is there at once* (`exchange`): the first picture of every day shows the invented meadow of 800 m, and a globe of 400 m stood there half as large for a second. The camera keeps its place in relation to the
  glass, so the same rule holds in the first half of the flight, too, and there it waits for the new streets
- *The light in the windows never flickers* (`touchedAt`, `swellOf`): a second touch switched its swelling off in one picture, and a child that drums made it blink. Now the last two touches count, and one that comes while the light swells changes nothing
- *The shadow under the foot begins at once* (`shadowBias` of `Weather`, `LITTLE_BIAS = 0.0008` instead of 0.004): a bright strip lay between foot and mat, and the globe seemed to float. Five values were photographed in the evening, by day and with the
  large shadow map: at 0.0012 a hair of it was left, at 0.0008 nothing, and no stripes on brass, roof or chair. All other scenes keep their value, nothing floats there

- *The haze of the streets comes while the camera comes down* (`hazeAt` in `flight.ts`, tested on every screen and globe): the way through the glass had one hard cut that nobody had seen. At 64 metres above the ground the town disappeared in haze from one picture to
  the next, because up there the haze began 2,400 metres further away. Now it changes as evenly as the camera flies, from the moment in which the streets have come out of the mist. `TRUE_M` lives in `camera/now.ts` for that, because `flight.ts` must stay free of the engine

**Seen by the fresh eyes** (11:55 UTC, with the repairs): the screen on 320x568, 360x780, 390x844, 400x640, 820x1180, 840x840, 840x1120 and 1024x1366 in both languages, with and without a friend, with the largest letters, big buttons and left hand, calm and read aloud, at night;
twelve quick touches; a walk through the real door that is closed in the middle of the flight and goes on; home again; midnight and the next morning; the real Android app (the foot stands firmly there, too, no stripes). Nothing broke.

**Every single picture of the flight** (12:05 to 13:00 UTC: by day, with dark glass, a small globe, calm eyes, the way home; a computer looked for cuts between two pictures). Found and repaired, each with a test:
- *In the thickest mist nothing of either world can be seen* (`thicker` in `fogAt` of `Weather`): since 10:38 the haze of all streets hides only 84 % (T-280, and there that is right), so a ghost of the little world turned into a ghost of the streets
- *The shadows of the streets come at 64 metres, while everything moves* (`isLow` in `flight.ts`), and no longer in the moment of the landing, where all of them jumped into a picture that stood still
- *The glass fades with the mist* (`stage_mist` in `glassFragment`): dark glass of the wardrobe tinted the picture until deep inside, and then went out
- *For calm eyes a veil lies before the eye* (`globe/Veil.tsx`), because the camera does not fly and everything that shines by itself shone through the haze and went out at once: lamps of the room, rings of light, letters. It covers the glow of lit windows too, and only a thing that
  glows itself can do that: the engine keeps all glow in a picture of its own. So the veil glows in black. Nobody else needs it, who flies has passed everything by then
- *In the browser the light stays until the next one has arrived* (`useLights` in `Weather.tsx`): the engine of the browser puts the light out as soon as one goes, and needs three more pictures for the next. Everything stood in the dark for a blink at the end of every walk and at every
  eighth of the day, in all scenes. The phones never did that, their engine was looked up
- The walk in `e2e/stage.spec.ts` now shows what a child sees, with the keeper beside the card and not behind it (third point of *Seen from outside*). The two points about `MapLayer.tsx` stand in T-098 now, which holds that file

**The very next step of the fresh eyes:** look at the new films `calm`, `calmhome` and `home` (`e2e/zz-little-world-eyes-cuts.spec.ts`, on GitHub since 12:57), then `npm run e2e -- stage -g globe` once more for everything together.

**In work** since 03:33 UTC, 30 December (page 2026-12-29-a, lane "little-world").
**Works in the real engine:** the little world of all eight globes (`globe/miniature.ts` = who stands where, pure; `clay/little-world.ts` = land, hills, paths, pond, house; `globe/Miniature.tsx`), windows and light in front of the door when it is
dark, smoke and "z" (`globe/SmallLife.tsx`), the shaking (`globe/Shaken.tsx`), the way through the glass (`globe/flight.ts`, `rising.ts`, `use-globe-view.ts`). Unit tests: `stage/miniature*.test.ts` (18).
**Looked at on machines of GitHub:** all eight globes in the evening, turned by a quarter and by a half, and by day (phone, small, tablet), the globe screen with all its panels in both languages, the story page, shaking with and without the pack of the
globe, a film of the way in and back out with held time, the calm way (06:39 to 07:32 UTC). No two worlds, no flash, no gap. Then every glass of the wardrobe, the story and the first evening with it: 13 tests, all green (08:03), and the seven tests of the globe on the
stage with the land that throws no shadow (08:21). In the real Android app the globe is as beautiful as in the browser and stands above Wick with its whole foot (08:08, look `phone-my9uecux`: globe, garden, first page and encounter).
**The last look at everything together** on machines of GitHub, with the heart of the plate and the closed horizon: `stage -g globe` 7 of 7 (08:57), and the screens that share the frame with the globe 18 of 18 (09:01: encounter, wardrobe, stall, globe, `on-stage`, handshake and campfire).
**Once more at the very end** (09:30 to 10:23 UTC): all eight globes in the evening from three sides and by day (8 tests), the globe screen on phone, small and tablet and the first page of the story in both languages (5 tests), and the globe in the real Android app with the
frame that asks with `useSize` since 08:43 (look `phone-my9wq5h7`). Nothing left to repair in any of these pictures.
**In the real iPhone app** (11:02 UTC, look `iphone-my9zmqzr`: `globe-overview`, `screen-globe`, `globe-walk`): the globe stands there by day and at sunset as in the browser, with house, armchair, pond, gate, glass, brass and mat. The run itself is red, because this
simulator has no graphics card ("Apple Software Renderer") and paints a few pictures a minute: the flight of four seconds was not over after four minutes, and in `globe-walk` the large pieces of the ground are missing, as T-224 has found. No fault of the globe.
**Still open:** only the last box, and a real phone in somebody's hand.
**The very next step:** somebody who did not build it looks at the pictures:
`E2E_GLOBES=cozy-hollow,backyard-wilds,puddle-harbor,crumb-kingdom,hullabaloo-fair,echo-attic,snowdrift-lane,dreamlight-library npm run e2e -- stage -g "little world"`, and `npm run look -- phone -g "^screen-globe$"`.
Repaired on the way, because they were red on slow machines of GitHub and waited for a time instead of for what happens: `turnCard` in `e2e/support/campfire.ts`, the held ribbon in `e2e/less-motion.spec.ts`, the double touches in `e2e/story.spec.ts`.

What the globe from outside costs, before and after (browser without a graphics card, 390 x 844, measured twice, 07:55 UTC). The time is that of the processor for painting one picture, so it does not matter what else the machine does; pictures per second
said something else on every machine of GitHub (before 4.42 on `low` and 2.96 on `normal`, after 3.18 and 1.41 on a slower one):

| | painting one picture | triangles | draw calls |
|---|---|---|---|
| before, `low` | 88 ms | 186,717 | 57 |
| after, `low` | 110 ms | 107,017 | 42 |
| before, `normal` | 190 ms | 186,717 | 57 |
| after, `normal` | 273 ms | 204,201 | 68 |

Read call by call: on `normal` about two fifths of what is new is painting the shadow of the little world, which did not exist before; the rest is looking it up in every point, and land and mat of fine clay. On `low` there is no shadow, two
fifths of the triangles are gone, and only land and mat are new. The first screen of every day is also the place where a phone finds out what it can do (`useMeter`): whoever cannot afford the shadow is on `low` after 190 pictures. None of this measures a graphics card, and nobody has held it on a real
phone yet.

Decisions, each with its reason:
- *One plan for all globes, every other one mirrored*, instead of eight arrangements: the way from the door through the gate is always found at once, and a new globe gets its little world without a line of code
- *The content says who stands where:* `edge` = the landmark in the middle at the back, the most frequent `green` = the trees, the **rarest** `green` = the best places (a carousel says "fair", a bush does not), the tallest `pavement` = beside the path,
  `water` = on the pond, `roof` = on the roof of the house. A globe with much water in its streets gets a bigger pond with two boats
- *The house is the same one everywhere*, of our own clay in the colours of the globe: home is what comes along. It is also there without a network
- *Every thing has a place with a radius* (`room`) and becomes smaller when it is wider than that (`heightOf`, with the box that the factory measures): so a test can say that nothing touches anything, also for models that nobody has drawn yet
- *The two worlds change places behind mist, by the distance of the camera* (`worldsAt`): there is no moment with both, no flash, and it is the same on the way back. The camera has its own even way (`wayBetween`), because the soft one of the rig rushes
  through the glass in 0.16 seconds and nobody sees anything
- *A walk that has just begun starts outside* and flies in after a short look. The handshake is another set, so without this nobody would ever see the way through the glass. Whoever comes back later in a walk comes down as before
- *Fingers turn the globe, the camera stays where it is*: the light of the room and the window that is mirrored in the glass keep their place. The camera looks at the table from a side where this window lies on the shoulder of the glass
- *The globe rocks, the table does not*: this is how one sees that somebody has touched it
- *Smoke of cotton wool*, as in puppet films, instead of particles: it is soft on every phone and stands still for calm eyes
- *Shadows only as wide as the glass*, and always switched on from `normal` upwards: the engine builds its shaders anew when a light with a shadow comes or goes
- *Things and people in the streets give no answer from outside* (`Landmarks.tsx`, `Figure.tsx`, `Wild.tsx`): otherwise a tap on the glass opens a well that nobody can see, or the keeper answers instead of the glass
- *As long as a model is on its way a tree or a round bush of clay stands in its place*, in the colours of the globe: a guest without a network sees a small garden and not a gap
- *The glass answers a finger only when the globe is seen from outside* (`view: 'overview'`): in the middle of a walk the tap `home` means "Go home?", and that question may not come because somebody has patted the glass on the way in
- *A finger rocks the globe directly* and does not go through the cue `shake`, because the cue shakes the camera too, and then it looks as if the room trembled. The answer to the finger: a wind chime, a soft tick in the hand, the light in all windows swells,
  flakes whirl. In calm mode only the light swells
- *The gate in the little world is the same door as the one in the streets* (`{ on: 'gate' }`): it opens the saga, also while the globe is asleep
- *A crocheted mat between the globe and the table*, in the colours of the globe: a brown foot on a brown table cannot be told apart. The table is not glossy any more, because it mirrored a bright blue patch next to the globe
- *Lamps of a room far behind, out of focus* (`RoomLights.tsx`): the camera looks down, so it never sees the sky, and behind the globe there was one flat colour
- *The friend that walks with the family is at home until then* (`AtHome.tsx`): it sleeps at the front, where nothing hides it, and wakes up for a moment when a finger touches it. So the globe is not a pretty ornament but the place where my own friend lives. It
  costs 9,000 triangles. Whoever has no friend yet sees the house itself snore
- *"Has just begun" is measured by the clock* (`outing.startedAt`), not by the playing time: that one is counted in steps of many seconds, and on a slow computer the flight never came
- *In the evening the glass is clearer* (`CLEARER` in `Around.tsx`): the pale veil that makes it glass by day looks like dust in front of lit windows
- *In the evening the mirrored window of the room is half as bright* (`stage_lamp` of the glass in `look/shaders.ts`; every other scene keeps the value that it had): it was the brightest place in the picture, and that place belongs to the lit house
- *The lamps of the room shine on slow phones, too*: eight flat pictures cost nothing that can be measured, and without them the upper half of the picture is one flat colour
- *The camera looks at the table always from the same side* (`TABLE_YAW` in `view.ts`) *and turns only where there is nothing but mist* (`isThrough` in `flight.ts`): at the beginning of a walk it stood where the phone looks, and then the window that is
  mirrored in the glass lay as a white band across pond and landmark. Nobody sees a turn in the mist
- *Whoever flies through the glass makes a breath of wind* (`passed`): the wind chime, and the flakes whirl once around the camera. So the way in belongs to the same toy that one has just touched
- *The smoke drifts towards the middle*, away from the glass: a test had found that it nearly touched it. For the same reason flakes start closer to the ground and fall more slowly
- *The picture is composed for globe and foot together* (`overviewShot`): the foot is wider than the glass and reaches further down, so the middle lies a little lower than the ground of the little world
- *Windows are painted last* (`opacity={0.98}` around them in `Miniature.tsx`): the engine collects everything bright in a picture of its own for the soft glow, and a roof that is painted later does not cover it there. So the windows of the back
  shone through the roof as four fuzzy balls. What is not quite solid comes after everything solid, and then a window that nobody sees leaves nothing behind
- *The lamps of the room cover and do not shine* (`blend="cover"`): the engine writes for every point how much of the film curve it gets. A picture that shines raises this in its clear corners, too, and the glass in front of it mixes it: by day three
  faint boxes stood in the glass. Found by reading every point after every single step of the painter
- *A shaken globe fills up* (`whirlOf`): two rings of flakes, high in the middle and lower all around, because the glass is lower there. A test follows the last flake in the last corner
- *Where little room is left, the foot stands behind the panel* (`overviewShot`): on the smallest phone two rows of buttons and five lines of Wick leave 184 by 133 points, and with its foot the glass was only 115 wide. Everybody wants to see the
  world, and nobody the wood. On every other phone nothing changes
- *The camera arrives at once when somebody turns the phone*: everything on the screen has another place then, and a slow swing would look like a mistake
- *Hearts of the friend are 2.4 times as large as in other scenes* (`AtHome.tsx`): it is so small in the globe that nobody recognised them
- *The inner ring of flakes rises higher than the friend's hill* (`whirlOf`): a shaken globe has to be full to the top, and before that the upper half stayed empty
- *The land throws no shadow* (`shadow={false}` in `Miniature.tsx`): the shadow of its hills is painted on it, and it is the largest model in the globe (9,278 triangles for a second time in every picture)
- *The height of the panels is asked for, not only waited for* (in `stage/OnStage.tsx`, today with `useSize` of `ui/surfaces/use-size.ts`): the real Android app never told how high Wick and the button are, so the camera put the globe into the middle of the whole screen, with its foot behind Wick.
  Proven there at 08:08 UTC, and with a test in `e2e/on-stage.spec.ts` that is red without it. The other places in the app that only waited: T-274
- *The floor of the island comes up behind its raised edge* (`packages/globe/src/models/island.ts`): the camera that lands behind the keeper saw a thin bright line of sky across the whole evening, because no chunk is drawn far away. A test looks from four heights
- *The heart on the brass plate is made of two long drops* that lean on each other: three balls looked like berries on a tablet
- *Tests take a picture of the globe only when the flight is over* (`everythingOnStage({ seconds: 60 })`), and a finger waits for a drawn picture: on a slow machine the flight takes longer than any fixed time
- *Pictures of the day wait until the light has turned* (`longer: 4` in `e2e/stage.spec.ts`): the lamps of the room are made anew for the day, and on a slow machine the first two pictures had none and a grey sky. In the game nobody sees this moment, the handshake lies in between
- *Light that shines through roofs in the streets* is the same fault as the one of the little windows. The cure is tried and stands in T-266, not in `MapLayer.tsx`, because T-098 holds that file

## Seen from outside (04:40 UTC, by somebody who builds nothing here)
The eight little worlds are lovely, and one recognises each of them at once. Two things to look at before this is finished:
- **The window that is mirrored in the glass lies exactly on the front of the house** wherever the house stands on the left (backyard, crumb, echo, snowdrift). Together with its lit windows it looks like an explosion in the pictures of the night, and hides the door by day. Beside
  the house, as in cozy and dreamlight, it is beautiful: let the mirrored plan mirror the reflection too, or put it where only trees are
- In the pictures `flight-03` to `flight-25` nothing moves any more: on a slow machine the way into the walk is over before the second picture. If you want to judge it, let time stand still (`holdTime`, `pass` in `e2e/support/games.ts`)

**Done** (06:58 UTC): the camera always looks at the table from the same side, so the window lies on the shoulder of the glass in all eight globes, above or beside the roof and never on the door; in the evening it is half as bright. The way in and the way
back were looked at with held time, 0.3 seconds from picture to picture.
