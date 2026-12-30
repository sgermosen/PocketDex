---
id: T-183
title: Keep notes off the way back and off the campfire on a small phone
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 05:47
by: 2026-12-30-a
needs: [T-044]
files: [apps/mobile/src/ui/shell/Toasts.tsx, apps/mobile/src/ui/shell/toasts.ts, apps/mobile/test/ui/notes.test.ts, e2e/shell.spec.ts, e2e/globe.spec.ts]
verify: npx vitest run --project mobile ui/notes && npm run e2e -- shell && npm run e2e -- globe -g "evening comes"
---

## Goal
A note at the top of the screen never lies on a button that somebody needs at the same moment. On 320 x 568 points a note with two lines does.

## What is there already
- `Toasts.tsx` puts the note right below the clock while a sheet lies in front. A sheet with much in it (a full bag) is as high as the phone, so its close button begins about 55 points below the clock, and a note with two lines is 65 points high
- Seen with *"Plumpo moves into your garden"* over the full bag, and in `e2e/globe.spec.ts`, "the evening comes": *"The sun is getting low. Time for the way home."* over the button of the campfire (`small`, Spanish)
- A second friend and a third one wait in the same queue, so the button can be covered for ten seconds. A push upwards sends a note away, which small children do not know
- `complaints()` in `e2e/support/friendly.ts` finds it already: "lie on top of each other"

## Steps
1. On a low phone with a sheet in front: the note leaves the side of the way back free (it begins right of it, or is one line high). Choose by the pictures.
2. On the globe: the note about the evening stands below the bar with the metres and the campfire, also with two lines.
3. A test in `e2e/shell.spec.ts`: a full sheet on `small`, a note with a long text, both languages, `game.picture()` without a complaint and the close button answers a touch.

## Done when
- [ ] No picture of `shell` and of `globe -g "evening comes"` has a complaint
- [ ] `npm run check` is green

## Where it stands
Just started.
