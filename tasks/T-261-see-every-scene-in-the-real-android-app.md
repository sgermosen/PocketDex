---
id: T-261
title: See every scene and every screen in the real Android app, on a machine of GitHub
phase: 2
tier: opus
size: M
area: tools
status: done
needs: []
files: [apps/mobile/src/debug/parade.ts (new), apps/mobile/src/stage/look/upper-edge.ts (new), apps/mobile/src/stage/look/Weather.tsx, apps/mobile/test/stage/upper-edge.test.ts (new), apps/mobile/src/debug/controls.ts, apps/mobile/src/stage/Root.tsx, apps/mobile/src/stage/camera/seen.ts (new), apps/mobile/src/stage/camera/shots.ts, apps/mobile/test/stage/moved.test.ts (new), e2e/camera.spec.ts (new), tools/parade.mjs (new), tools/look.mjs, tools/test/look.test.ts, .github/workflows/look.yml, AGENTS.md]
verify: npx vitest run --project tools look && npm run typecheck -- mobile
parts: []
---

## Goal
The browser draws with the same 3D engine as the phone, but not through the same door: on a phone every material, picture and text goes through Java or Objective-C. The first native pictures showed grey sheets where light should be, and nobody had noticed
it in the browser (T-176). Until now the machines of GitHub show us only the first scene of the real app. After this task one command shows all of them:

`npm run look -- phone -g "garden|encounter"`: eight minutes later the pictures lie in `.shots/phone/`.

## How it works
- The slow part of a native build is Java and C++. They rarely change. So the last app of "Native apps" (`mirabrilla-android`) gets a new JavaScript bundle, is signed again with a key made up on the spot, and starts on the emulator.
- The bundle has the test controls (`EXPO_PUBLIC_HARNESS=1`) and a list (`EXPO_PUBLIC_PARADE`). The app shows itself: it opens one scene after the other, says in the log `PARADE photo <name>` and waits a few seconds.
- `tools/parade.mjs` reads the log, takes the pictures, and collects what the engine and the app complained about.

## Steps
1. `apps/mobile/src/debug/parade.ts`: the scenes of `e2e/stage.spec.ts`, the garden, the glow-up, the photo and the screens that work without a server.
2. `tools/parade.mjs --pack` (bundle, exchange, sign) and `--play` (install, start, take pictures).
3. `look.yml`: a wish for the file `phone` goes to a job with an emulator, all others to the browser as before.
4. One line under *Commands* in `AGENTS.md`.
5. Look at every picture beside the one of the browser. What is different becomes a task or a line in the task of its owner.

## Easy to get wrong
- Pictures and models of the app are resources of the package, and the exchange leaves them as they are. What was drawn after the last `[native]` build is missing in the parade
- `EXPO_PUBLIC_*` are constants of the bundle. A store build contains neither the parade nor the controls, `tools/native-privacy.mjs` and T-099 look for `__game`

## Done when
- [x] One command brings back pictures of all kinds of scenes from the real Android app
- [x] Every picture was compared with the browser, and every difference is written down

## Where it stands
**Works on this computer:** the bundle (32 s) and the code of its engine (24 s). Steps 1 to 4 are written, with tests for what the app says and for the wishes.
**First run on GitHub** (`phone-my9ker99`, 30 December, 03:14 to 03:26, green): `title-dark`, `title-lit`, `encounter-mist`, `encounter-clear` and `garden` from the real Android app. The signs, letters, glass and buttons are the same as in the browser to the eye.
What is different:
- `title-dark`, the first scene after the start: no beam of the moon, wall and window darker. In `title-lit`, minutes later, both beams, the glow and the warm walls are there. Either the emulator was late, or the first mount is at fault: the step `title-late` shows the
  dark attic again after a minute
- Dust and sparks are larger and harder white dots than in the browser, halos and beams are thin: explained and repaired in T-176, to be seen in the next parade
- 71 times *Unable to generate missing tangents for this model* in the log, without anything to be seen
- Eggs instead of friends and no scenery: `npm ci` writes an empty list of the built-in models, and the lists of the assets did not get past it. Repaired in `look.yml`
**Runs 2a and 2b** (`encounter…`, `showcase…`) ended red without one picture: Android had put its home screen in front and closed the app after 35 and 67 seconds, and the tool waited 25 minutes for it. Why it was closed could not be read any more, the log of the phone
is short. Since then `tools/parade.mjs` keeps the whole log, looks every ten seconds whether the app is in front, calls it back, says who closed it (`fate`), starts it again at the scene where it stopped (link `mirabrilla://parade/<name>`) and leaves a scene out
that kills it twice.
**The rest of the scenes goes in parts,** because one emulator needs two to four minutes for a scene.
**A small flaw:** two looks that are started in the same moment need something new each, otherwise the second one says that nothing is new since the last save and ends with 3.
**`phone-my9n7s70` and `phone-my9n9bjr`** (04:37 to 04:50 UTC, both green, the first runs with the new guard): attic, meeting, campfire and eight screens. `title-late` and `title-dark` both have the beam of the moon now, soft and blue, so the first mount was never at fault.
Lantern, table, tent, fire, friends, letters, signs and buttons are the same as in the browser. The dust was still large and white, **because it was the app from before the repair**: GitHub does not sort its list of artifacts by time, and `look.yml` took the first one. It takes
the newest one now (`max_by(.created_at)`, held by a test).
Of the screens each one lay above the one before, so `screen-settings` and `screen-legal` were photographed while they were still rising. Since then every screen stands alone above the globe and gets four seconds. A meeting does not open by itself (`GlobeScreen` does that when a
grown-up finger touches it), so the scene opens it.
**`phone-my9nsnys`** (04:54 to 05:10 UTC, green, the newest app with the repair of T-176): attic three times, meeting with and without Mist, campfire, Glow-Up in the light and after it, photo. Compared with the browser side by side, and at full size where something is small:
- Colours, letters, signs, beams, glow, Mist, fire, coloured lamps, stars, the pink circle, and now also dust and sparks are the same
- The camera stands farther away and a little to the side in `encounter-*`, `campfire` and `photo`. Here stood that it was still flying in because the emulator is slow, and that this is no fault. **It was one, on every Android phone:** see *The camera that did not listen* below
- 62 times *Unable to generate missing tangents for this model* in the log. We have no bumps that would need them, nothing is to be seen
**`phone-my9ntwxc`** (05:00 to 05:23 UTC): garden, family, wardrobe, bag, settings, legal text, credits, meeting, walk, whole globe, evening, Cheer-Off, both podiums: 14 of 15. Beside the browser everything is the same: pictures drawn by hand, stitches, dashed circles, sliders, the tail of the
bubble, the hyphen in the ribbon, glass, haze, letters. What was found:
- `screen-legal` shows the settings again, still rising: whoever opens a sheet over a sheet in the parade gets the first one on slow machines. The text itself was seen in the browser
- The app ended twice when a sheet closed: a function without the mark `'worklet'` (T-267, repaired)
- `globe-asleep` was not ready after four minutes. The emulator draws less than one picture in a second, and the camera wants to arrive first. No fault
- **On paper (`screen-family`, `screen-credits`) the clock and the battery of the phone are white on cream, nobody can read them.** In the browser the page of paper is noticed and `SystemBar` asks for dark letters (`e2e/less-motion.spec.ts`, last test). Since 06:04 UTC the parade asks Android itself
  (`whiteClock` in `tools/parade.mjs`) and is red when its clock is white on paper; `phone-my9qckj1` shall say who did not listen
**`phone-my9ohntx`** (05:31 to 05:46 UTC, green): the eight games and the page that places the globe. No crash. But the message *Pixel Launcher isn't responding* of the emulator covered the middle of all nine pictures. Android reads the switch `hide_error_dialogs` only when its screen changes, so it is
set before the new size now, and the home screen is closed once.
**`phone-my9qckj1`** (06:20 to 06:25 UTC): **the white clock was no fault of the app.** On the first screen (`screen-family`) it is dark on cream, as it should be. On `screen-credits` the picture of that moment still shows the settings from before: the log says that one picture took the emulator 24 seconds, so the photo
came before the page, and the page tells the clock what it is made of only when it has arrived. The app now lets the drawing thread count some pictures before it asks for a photo (`drawn` in `debug/parade.ts`), and `tools/parade.mjs` looks at the clock a second time after three seconds. That also explains
`screen-legal`, and two sheets in a row wait for each other now (`nobodyLeaves`).
**`phone-my9px4ur`** (06:09 to 06:33 UTC): the message of the emulator is gone, but another question lies over 14 of the 15 pictures: *twelve × twenty-three*, ours. The page with the map asks for a grown-up, a phone without a lock asks for a product, and nobody was there to say it. The parade answers now by itself
(`grownUpGate.onChange` in `parade.ts`) and says so when a question is still open at the moment of the photo.

**The camera that did not listen** (found 07:50 UTC in the pictures of all runs laid beside the browser, repaired 07:54 UTC, commit `154e88e`). In the real Android app the picture was nearly always taken from somewhere else: meeting and games from much too near, from the side and from above, attic, campfire and Cheer-Off from
too far away, and on the walk the keeper stood at the right edge.
- **Cause, read in the compiled engine (3.6.0):** the game moves the camera with commands past React. For an ordinary node `VRTNode.setPosition` tells the engine at once. `VRTCamera.setPosition(float[])` only writes the place down, and `onPropsSet()` hands it over: when one of the *properties* changes, and the only one we give is the opening of the lens. Two scenes with the same
  lens one after the other (whole globe and meeting: both 36 degrees) and the camera stays where it was. On a real phone it would not have followed the keeper, and fingers could neither turn nor zoom the globe. The iPhone (`-[VRTCamera setPosition:]`) and the browser hand it over at once, so nothing there could show it
- **Repair:** the camera stands in a `ViroNode`, and that one is moved (`stage/Root.tsx`). `updateCamera` of the engine takes place and direction of the node around it. `apps/mobile/test/stage/moved.test.ts` lets nobody move a camera, a light or a sound by itself again
- **Whoever looks at a picture does not see such a thing at once, so the engine is asked now:** `g.camera()` (`stage/camera/seen.ts`, only in test builds) says how far its camera is from the place where the game has sent it. The parade is red when that is more than a twentieth of the way or three degrees, half a minute after the scene was ready. `e2e/camera.spec.ts` holds
  that the question itself is right

**Proven in the real Android app, 08:30 UTC.** 22 pictures with the repaired camera, each one laid beside the same scene of the browser, and in all of them everything stands where it should: attic, meeting with and without Mist, friend on the podium, Cheer-Off, campfire, photo, walk, whole globe, garden, *Tickle Bubbles*, *Tippy Tap*,
*Copycat*, *Lullaby* and the page of a meeting (`phone-my9uc0v9`), ways to play, handshake, screens *campfire*, *creature*, *glow-up*, *Cheer-Off stage* and *Cheer-Off* (`phone-my9uitcf`). The parade asked the camera of the engine each time and had no complaint. What was noticed besides:
- `title-lit` was photographed before its two blue beams were there: it is the first scene of the run. The same app shows them in `screen-handshake` and in the pictures of the finger (T-265)
- In `globe-walk` the card hides the keeper, here and in the browser. That belongs to the test and not to the game: `g.scene(…)` without `covers` does not tell the camera how high the card is. In a played walk the keeper stands above it
- `phone-my9uitcf` ended after seven of twenty pictures, because the emulator had ended by itself (`device offline`). Since 08:28 UTC the parade switches it on again and goes on at the first missing scene (`revive` in `tools/parade.mjs`, held by `tools/test/parade.test.ts`)
- The white clock of the phone was hard to read on a light sky (walk, garden, Cheer-Off), and those are the scenes in which grown-ups look at it. Repaired 08:42 UTC: `stage/look/upper-edge.ts` computes how light the sky is behind it, `SystemBar` in `App.tsx` asks for dark letters. `e2e/camera.spec.ts` compares the rule with the painted sky
- Every tray (settings, bag, ways, stage) had a hair of dark veil at both sides. Android makes round paper with a border 0.8 pixels smaller (`BackgroundDrawable`, `pathAdjustment`). Repaired 08:41 UTC: the light edge of the tray is an inner shadow now, and no border (`ui/surfaces/Sheet.tsx`)
- `web-bag-my9w2jav` (08:51 UTC): in the browser the edge of the tray without a border cannot be told from the old one, four places enlarged side by side, and the test of the clock is green

**The last thirteen screens on Android** (`phone-my9vhspy`, 08:12 to 08:46 UTC, green, with the app from before the last two repairs): *coop*, *story*, *friends*, *trades*, *gifts*, *parents*, *safety*, *report*, *approvals*, *store*, *register*, *login* and the question for a grown-up. Everything is as in the browser: 35 of 35 pictures with the
repaired camera are right now. The emulator ended by itself at `screen-friends`, was switched on again and went on there, so `revive` works.

**Five scenes in the real iPhone app** (`iphone-my9ucjpp`, 08:17 to 08:52 UTC): meeting, campfire, walk, whole globe, *Tippy Tap*. Each stands beside its picture from Android and is the same: camera, light, shadows, glass, Mist, letters. The camera of the iPhone was never wrong. Three things differ, none of them a fault of the game:
- The look says red, because no scene was finished within four minutes of the clock. The simulator draws less than one picture in a second, and the camera is allowed a tenth of a second for each. The photos were taken when it had arrived (after 276 to 613 seconds)
- Triangles that reach far out of the picture are missing at its left edge (`game-tippy-tap`: a piece of the sky and one of the ground are black; `globe-walk`: the ground beside the path is darker). T-224 has found out about that, and T-005 looks at it on a real phone
- `globe-walk` came to its end this time: the ground of the walk can be judged there except for these pieces

**Next:** on Android four screens with the largest letters (`large letters: screen-settings|screen-credits|screen-legal|screen-bag`), and `match|garden|globe-walk|screen-gifts|screen-story` once more, to see the two repairs of 08:41 UTC on a phone. Both are on their way since 08:57 UTC.

**Seen from outside** (2026-12-29-a, lane "settings", 04:36 UTC): the parade has no page yet that is mostly letters. Three lines would show one of each kind on the real Android app: `'screen-settings': screen('settings')`, `'screen-legal': screen('legal', { text: 'privacy-for-children' })` and
`'screen-credits': screen('credits')`. What could look different there: the shadow and the tail of the bubble, dashed circles, the hyphen that does not break in the ribbon (U+2011 is not in our two fonts), and the string of the volume.

**Seen from outside** (2026-12-29-a, T-071): the page that places the globe (`placeGlobe`) paints its map with Skia (`Skia.Surface.Make`, `PathBuilder`, `drawPath`) and moves it with two fingers. So far only a browser has seen it. Please add it to `PARADE`, for example
`'screen-place-globe': async (g) => { g.place(); g.parent(true); await screen('placeGlobe')(g); await pause(4_000); }`. Is there no server for the streets, the map stays empty and says so below; then `screen` alone is worth a picture as well, without `g.place()`.

**Seen from outside** (2026-12-29-a, T-061): the pages that bring a second phone into the family have only been seen in a browser. Two lines would show them on the real Android app, both work without a server:
`'screen-join': async (g) => { g.grownUp('yes'); await screen('joinFamily')(g); }` (two cards with drawn people) and `'screen-pair': async (g) => { g.grownUp('yes'); await screen('pairPhone')(g); }` (a guest reads that a family account comes first).

**Seen from outside** (2026-12-29-a, T-030, 05:45 UTC): of the welcome, the first five minutes of every family, a phone has only ever shown the dark attic, and the label below the lantern has moved since then. Four lines would show the beats that
can be reached without a finger. All four were tried in the browser at 411 x 914, in this order. The last one takes the player away, so it stands at the very end, or `g.guest({ ageBand: 'kid' })` comes after it:

```ts
const welcome = (g: GameControls): void => {
  g.nav.reset('globe');
  g.nav.reset('welcome');
};
'welcome-keeper': welcome,
'welcome-friends': (g) => { g.run({ type: 'flag', key: 'ui:welcome', value: 5 }); welcome(g); },
'welcome-door': async (g) => { g.run({ type: 'starter.choose', speciesId: 'plumpo' }); welcome(g); await pause(5_000); },
// the hand with the label comes after four seconds, and the label has to stand below the foot of the lantern
'welcome-lantern': async (g) => { await g.stores.game.getState().forget(); await pause(8_000); },
```

**Seen from outside** (2026-12-29-a, T-034, 06:35 UTC): the eight pictures of the games in `phone-my9ohntx` were compared with the browser.
- **Whatever Skia paints is missing on this emulator, and that is no fault of the app:** the heart of `game-warm-heart`, the Mist of `game-statue`, every spark (`src/fx`), the map of `screen-place-globe` (grey). The log says why: the emulator translates the app
  from arm64, because the AR library exists for nothing else, its translator does not know three functions of ANGLE (`berberis: eglGetProcAddress("glMultiDraw...ANGLE") failed`), and so `GrDirectContexts::MakeGL failed`. ANGLE itself has to stay for the AR library
  (`native.yml`, `APP_DRIVER`). So these four can only be judged on the simulator of the iPhone (T-224) or on a real phone. A Skia picture that is grey or missing here needs no repair.
  **Better since 30 December, 11:48 UTC:** `npm run look -- phone -g "without 3D: game-warm-heart|screen-place-map"` leaves the 3D picture and its driver out, and then this emulator shows everything that Skia paints.
- **The button "That is enough" was as high as everything above it together.** That is the habit of phones that `src/Root.tsx` has switched off since 06:24 UTC (T-099). Every button without `wide` in pictures from before is too high for the same reason.

**Seen from outside** (2026-12-29-a, T-099, 06:37 UTC): in `phone-my9px4ur` a question for a grown-up lies over `screen-join` and over all eleven scenes after it. `g.grownUp('yes')` is heard only by the pretended phone of the browser (`services/harness/grown-up.ts`); in a finished
app the real question comes up and stays. Its answer is known there: `const asked = grownUpGate.current(); if (asked) grownUpGate.answer(asked.factors[0] * asked.factors[1]);` (`services/grown-up/gate.ts`), a moment after the page has been opened. And one scene before it is worth its minute,
because no other one shows a question: `'question-grown-up': async (g) => { void g.ask('Open the door'); await pause(2_000); }`, with `grownUpGate.cancel()` at the beginning of the next one.
**That the card in these pictures goes from the upper to the lower edge, without title and reason, was a real fault of the app on both systems.** React Native gives a box all the room there is as soon as something in it may grow; the box of every toy is free of that since 07:12 UTC (`Layout` in `src/ui/controls/Toy.tsx`, T-099). In all pictures from before, many buttons without `wide` are
much too tall. **So was the card of `screen-place-globe`:** the grey there is not a map that Skia has left out, it is the card *The place stays on this phone* (exactly its colour), over the whole page. It hides everything that a family has to read there.

**Seen from outside** (2026-12-29-a, T-099, 07:44 UTC): **with the toy of 07:12 UTC the real app is right** (`phone-my9ssftm`): `screen-place-globe` with its picture, its words and *Copy from another phone*, then `screen-species`, `screen-quests`, `screen-settings`, `screen-join` and `screen-pair`, each line for line as in the browser.
A wish, when there is time: **the largest letters of the system.** Nobody has seen `src/ui/text/whole.native.ts` at work on a phone (a long word gets smaller instead of breaking, T-104), and the browser has another way of doing it. `adb shell settings put system font_scale 2.0` in `install()` of `tools/parade.mjs`, behind an option,
would show *settings*, *credits* and all the others that way, and line H7 of the sheet in `apps/mobile/README.md` would only be left for a hand.

**Seen from outside** (2026-12-29-a, lane "settings", 08:25 UTC): **the photos show the legal texts of an older day.** `phone-my9uuzo3` (08:17) has the code of 08:10, but its page `screen-legal` says *Version 2026-12-24*, and `docs/legal` of that commit says *2026-12-30*. The reason: `cp -R lists/. apps/mobile/` in `look.yml` (twice)
lays the whole `src/generated` of the last native build over what `npm ci` has just written, `legal.ts` as well. Repaired at the root: since 08:22 `assets.yml` hands over only `assets.ts` of that folder. That counts from the next native build on; whoever wants it earlier writes `npm run legal` behind the copy. Native builds and releases
were never wrong: they build everything from one commit, and `release.yml` writes the texts once more.
**Answer (08:36 UTC):** thank you. Both places in `look.yml` run `npm run legal` behind the copy now, so the next photos have the texts of their own commit.

**The last two looks (09:06 and 09:08 UTC, both green, no crash):**
- `phone-my9wfq53`: *settings*, *bag*, *legal* and *credits* with the largest letters of the system. Titles, rows, bubbles, sliders and buttons grow and break between words, nothing is cut, no word is torn. **One fault, on both systems:** the number of the level beside the face is a dot of four points. A phone shrinks a line that is
  higher than its box, without an end, and `minimumFontScale` is read by neither Android nor the iPhone in React Native 0.88 (`TextLayoutManager.kt`, `RCTTextLayoutManager.mm`). `ui/text/shrink.ts` does the same in the browser since then, so every browser test sees such a line; the repair is in T-104
- `phone-my9wg7bq`: *match*, *globe-walk*, *garden*, *story*, *gifts*. The clock is dark on the light sky of the first three and white on the evening of the story and above a sheet. The sheet has its own colour up to the last pixel on both sides, the veil is gone. With `cores: 4` a scene took 61 to 145 seconds, about as long as before
