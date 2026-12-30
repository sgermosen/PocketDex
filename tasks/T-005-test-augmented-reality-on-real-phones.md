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
4. Type (T-023 was built without a phone): open the gallery page `form` on an iPhone, on an Android phone before version 15 and on one from 15 on. Touch *Password* on the page, *In a sheet* and *In a question*: the field with
   its note and *Go on* stay above the keyboard, and everything comes back when it closes. Also: with the row of suggestions switched on and off, after the back button of Android closed the keyboard and the same field is touched
   again, after another app was in front, with a keyboard that floats on an iPad, and that scrolling the page puts the keyboard away.
5. Look at the lamps and wells of the globe for a minute (T-029): they sway without a stop between two rounds of their clip, and one that is far away goes on where it was when we come closer. With *Read to me* on, a question is read
   aloud, and the music goes on under the voice.

## Done when
- [ ] A table with results and a task for every problem
