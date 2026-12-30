---
id: T-005
title: Test augmented reality on real phones
phase: 3
tier: human
size: M
area: app
status: open
needs: [T-097, T-098, T-099]
files: [apps/mobile/README.md (new)]
verify: npm run typecheck
---

## Goal
Containers have no camera, so nobody has seen the scenes in a real room yet.

## Steps
1. Build a development client (see `apps/mobile/README.md`) for an iPhone and for two Android phones, one of them cheap.
2. In a bright room, a dark room and outdoors: encounter, photo with three friends, tabletop globe.
3. Write down: time until the floor is found, size, shadow, lost tracking, temperature and battery after ten minutes.
   Before the doors of T-098 exist: shake the phone with the debug build, *Real room*. What no browser can show, in the order of what would be worst:
   - **The camera goes off.** The green light of the phone is out one second after *Close the camera*, after another page came above it, after the app went to the background and after the screen was locked
   - **Away and back in every moment** (iPhone above all): press the side button while the curtain closes, while Wick looks for the floor, and with a friend on the carpet. Also a phone call and the control centre. The app must still be there, and the
     normal picture comes back. The two engines wait with changing places until the app is in front again (`keepGoing` in `stage/clock.ts`), because an iPhone ends an app that draws in the background
   - **Five times in and out**: nobody is white or grey afterwards, the Mist still thins, the memory does not grow (Xcode, *Memory*; Android Studio, *Profiler*). Behind this are the 250 ms between two engines (`PAUSE_MS`)
   - **Google's service on Android**: not installed, too old, and *no* in the Play Store. After a *no* the next touch must bring the notice for grown-ups again, never the store to a child who is alone
   - **The shadow on the floor** (material `shade`) is a shadow and not a black square, and **the box around a friend** (`touch`) cannot be seen, only touched
   - **A photo with the camera in it** (`snapshot()`): is the room on the picture? Android draws the camera into a surface that a copy of the view may leave black. Then `sceneNavigator.takeScreenshot(name, false)` in `picture.native.ts`, never `true`
   - **A slow phone, or the battery saver** (no bloom): the Mist is silver, not soot (`colorWriteMask` of `THROUGH` in `look/materials.ts`)
   - The camera permission is taken away in the settings while the app is open, and given back there. Lost tracking: hand on the lens for five seconds, ten times. The friend stands at the same place as before, at most a hand beside it
   - Ten minutes with three friends: warmth of the back, frames per second, battery. More than 5 % or a warning of the system: lower the shadow map in the room first (`shadowMap` in `quality.ts`)
4. Type (T-023 was built without a phone): open the gallery page `form` on an iPhone, on an Android phone before version 15 and on one from 15 on. Touch *Password* on the page, *In a sheet* and *In a question*: the field with
   its note and *Go on* stay above the keyboard, and everything comes back when it closes. Also: with the row of suggestions switched on and off, after the back button of Android closed the keyboard and the same field is touched
   again, after another app was in front, with a keyboard that floats on an iPad, and that scrolling the page puts the keyboard away.
5. Look at the lamps and wells of the globe for a minute (T-029): they sway without a stop between two rounds of their clip, and one that is far away goes on where it was when we come closer. With *Read to me* on, a question is read
   aloud, and the music goes on under the voice.

## Done when
- [ ] A table with results and a task for every problem
