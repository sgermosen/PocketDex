---
id: T-005
title: Test augmented reality on real phones
phase: 3
tier: human
size: M
area: app
status: open
needs: [T-097, T-098, T-099]
files: [apps/mobile/README.md]
verify: npx vitest run --project tools documents
---

## Goal
The machines of this project have no camera, no hand and no pocket. So nobody has seen the friends in a real room yet, felt how warm a phone gets, or typed into this game with a real keyboard. One person with three phones closes that gap.

## Read first
- [`apps/mobile/README.md`](../apps/mobile/README.md): five ways in which a phone gets the game, the sheet with everything that only a phone can show, and where to look first when a line is wrong

## Steps
1. Three phones: an iPhone, a good Android phone, and a cheap one as a child gets it (about 100 euros or five years old). One of the two Android phones is older than version 15 and the other one is not, because their keyboards behave
   differently (line S3). An iPad for a quarter of an hour, if there is one.
2. Fill in the sheet. Begin with app A: it needs five minutes and no computer. Then app B for the group R and for typing, and C and D for the rest. The group M waits for the store accounts (T-003), and the lines "after T-098" for T-098.
   Within the real room the first four lines count most: a camera that stays on, or an app that disappears, would be worse than any shadow.
3. What is wrong becomes a task of its own, with the phone, the line and what you saw. Its number goes into the sheet.
4. Correct the five ways on that page where they were wrong. They were written without a phone, too.

## Easy to get wrong
- No machine of ours can take this over: the 3D engine comes for the processors of phones only (`arm64-v8a`, `armeabi-v7a`; looked up in `viro_renderer-release.aar` 3.6.0 on 30 December 2026), and the ARCore for emulators is made for those of computers. The simulator of the iPhone has no ARKit at all
- A debug build says nothing about speed, warmth and battery, and an app with test controls nothing about steps
- Everybody can read this repository: no name, no address, no street, no picture of people or of a room

## Done when
- [ ] No cell of the groups P, R, H, S and V says `–` any more
- [ ] Every problem has a task
