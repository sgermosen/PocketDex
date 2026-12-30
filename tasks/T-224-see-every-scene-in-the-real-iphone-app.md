---
id: T-224
title: See every scene and every screen in the real iPhone app, on a machine of GitHub
phase: 2
tier: opus
size: M
area: tools
status: taken
since: 2026-12-30 03:31
by: 2026-12-29-a
needs: [T-261]
files: [tools/parade-iphone.mjs (new), tools/look.mjs, .github/workflows/look.yml, .github/workflows/native.yml, tools/test/look.test.ts, AGENTS.md]
verify: npx vitest run --project tools look
parts: []
---

## Goal
[T-261](T-261-see-every-scene-in-the-real-android-app.md) shows every scene in the real Android app. The iPhone has another engine underneath (Metal and Objective-C), and it was the one with the grey sheets. Nobody in this project has a phone at hand while it is
built, so what a simulator shows is the first look that anybody gets.

## How it works
- `npm run look -- iphone -g "garden|encounter"`, the same command as for Android with another word
- The app for the simulator is a folder. "Native apps" keeps it (`mirabrilla-ios-simulator`). `main.jsbundle` in it is exchanged for one with `EXPO_PUBLIC_HARNESS=1` and `EXPO_PUBLIC_PARADE`, then the app is signed again without a name
  (`codesign --force --sign -`). That takes two minutes, a build with Xcode a quarter of an hour
- The app shows itself with `apps/mobile/src/debug/parade.ts` of T-261 and says `PARADE photo <name>`. `log stream` with the subsystem `com.facebook.react.log` hears it
- Pictures and models are files in that folder, so new ones go in with the bundle. On Android they cannot (T-261)

## Steps
1. `tools/parade-iphone.mjs --pack` (bundle, compile, exchange, sign) and `--play` (simulator, start, pictures, what the engine complained about).
2. `look.yml`: a job `iphone` for the wish of that name, on the machine that `IOS_RUNNER` names. `look.mjs` sends it there.
3. One line under *Commands* in `AGENTS.md`.
4. Look at each picture beside the one of the browser and the one of Android. What is different becomes a task or a line in the task of its owner.

## Easy to get wrong
- The simulator draws on the processor: a scene takes up to a minute. The script waits for the word in the log, not for a number of seconds, and has an end for the whole parade
- A warning reaches `log stream` always, an ordinary line only with `--level debug`
- The parade must never be red because a picture is ugly. It is red when the app has stopped before its end

## Done when
- [x] `npm run look -- iphone` brings pictures of all kinds of scenes from the iPhone simulator (a look of its own instead of a run with `[native]`, see below)
- [x] Every picture was compared, and every difference is written down

## Where it stands
**The word is there** since 04:18 UTC: `npm run look -- iphone -g "garden|title"`, job `iphone` in `look.yml`, `PHONES` in `tools/look.mjs`, `tools/parade-iphone.mjs`.
A scene takes up to four minutes: in the first start of run 52671161532 the simulator needed three minutes for the light of one studio alone (`Convoluting texture`), so all fourteen do not fit into the 40 minutes of one parade: four per look.
Decided: a look of its own instead of a step in `native.yml`, because then it can be repeated within minutes, by both accounts, without a build. The app comes from the newest run of *Native apps* that made one.

**First look, 04:54 UTC** (`title-lit garden campfire showcase-keeper`, app of run 52671161532), every picture held beside the browser and Android:
- All four are the same picture as in the browser: the lantern with its glow and both moonbeams, the garden with stall, wardrobe, photo wall and its six inhabitants, the firelight on faces, tent and ground, the keeper with soft skin and lantern. Letters, glass of the bubble, buttons and the board at the bottom are right, also under the
  notch and above the line at the bottom
- **Triangles are missing at the edge of the screen**, black in `title-lit` (wall, left) and `showcase-keeper` (sky, top left), pale in `campfire` (hills, left). Each of them is a large triangle that is cut by the edge of the picture. Android and the browser draw them. Probably the pretend graphics card of a virtual Mac: T-005 looks at
  it on a real phone. When it is there as well, walls and sky need smaller triangles
- The camera of three scenes was still on its way after four minutes of the clock (`still waits for the camera`), so the look says red. The pictures are right all the same
- 85 × `Unable to generate missing tangents for this model` in the log: the engine wants them for bumps, our models have none. Harmless

**Second look, 05:27 UTC** (`globe-asleep encounter-mist encounter-clear match`): the creature in the Mist, the clear one and the four on their cushions are the same pictures as in the browser, with soft Mist, wool, brass and flags. `globe-asleep` was not finished after four minutes: sky, moonlight and the lamp are there, the globe itself is not yet
(it came first and also waited for the start of the engine). It gets a second chance as the last one of a look, when the engine is warm.
**Third look, 06:02 UTC** (`title-dark title-late photo showcase-creature`, and the list brought `screen-photo` along): brass, glass, moonlight, the stage of the creature and the four in front of the camera are the same pictures as in the browser. No new difference.
**Fourth and last look, 06:30 UTC** (`glowup-glow glowup-after globe-asleep`): both moments of the Glow-Up are the same as in the browser: the bright shape, the ribbon of light around it, the ring on the ground, the crown of the new one. One black triangle at the left edge in each, exactly one piece of the dome of the sky (11 by 9 degrees).
`globe-asleep` again did not finish within four minutes, and this time it says more: **the ground around the lantern is a fan with every other piece missing.** Its triangles are the largest of all, they reach from the feet of the player far beyond the screen. So this simulator leaves out triangles that reach far out of the picture. Such a machine cannot judge the globe.

**All fifteen scenes were seen.** What stays for people with a real iPhone (a line for the sheet of T-005 is on its way through T-099): the globe while walking, and whether anything black shows at the edge of the picture. Real graphics cards cut such triangles since the first iPhone, so nobody should change anything before that. If it is there after all: `SKY_RADIUS` in
`look/Weather.tsx` has 32 by 20 pieces, the walls of the attic and the ground of the globe need smaller ones.

**Seen from outside** (2026-12-29-a, 30 December, lane "settings", look `screen-settings screen-legal screen-credits`, 05:34 UTC, job 163056187673):
- **A picture of a screen shows the one before it.** `screen-legal` is the settings on their way down, `screen-credits` is the page of the text on its way out. `pause(1_500)` in `parade.ts` counts the time of JavaScript, while the simulator is minutes behind with drawing (`Convoluting texture`, 05:41 to 05:43). Before `photo` it would have to wait until the phone itself
  has drawn, for example 30 pictures: `scheduleOnUI`, a `requestAnimationFrame` that counts, and `scheduleOnRN` back. A spring needs that many, because it never takes more than 64 ms per picture
- **Every word in Baloo sits 3 to 5 points too high on the iPhone**, in buttons, titles and numbers. Reason, measures and repair are in T-104, *Seen from outside*, because `Words.tsx` belongs to it
