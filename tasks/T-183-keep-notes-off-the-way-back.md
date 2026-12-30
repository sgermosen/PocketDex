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
files: [apps/mobile/src/ui/shell/Toasts.tsx, apps/mobile/src/ui/shell/toasts.ts, apps/mobile/test/ui/notes.test.ts, e2e/shell.spec.ts, e2e/globe.spec.ts, docs/guides/ADD_A_SCREEN.md]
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
- [x] No picture of `shell` and of `globe -g "evening comes"` has a complaint
- [ ] `npm run check` is green

**Seen from outside** (08:18 UTC, review of the rules): on the small phone a note that comes while a sheet is open lies on the grip of that sheet for some seconds. The cross stays free, so nobody is locked in. `e2e/bag.spec.ts` was red now and then because of it (the note of the quest *Two Is More* after the handshake) and waits for it now.

## Where it stands
**What works.** `noteShape` in `toasts.ts` decides where a note lies, `Toasts.tsx` measures it and draws it:
- over a sheet: in the middle; too high for the room above the way back = smaller letters; still too high (three lines, large letters, a keyboard) = it begins right of the way back
- over the 3D picture on a phone below 700 points: small letters, and the side of the thumb stays free (the note had covered the bag as well), mirrored for left-handed people
- **why the campfire was covered**: the note already stood below the bar, but it flew over the button when it came and when it went. Now it takes a small step up from below, and on its way out it no longer catches touches
- tests: `ui/notes`; `shell` "a long note over a full bag" (four tests: letters 1 and 2, both languages; a finger on the way back finds it while the note lies there); `globe` "the evening comes" watches the note picture by picture from the first to the last

**What is missing, outside of these files.** When the phone was away and dusk and sunset are told in the same moment, the note "The sun is getting low" lies for four seconds on the words of Wick that say the same. The answer to `outing.sunset` in
`fx/reactions.ts` should send away the note with the key `sun`; T-053 has that file.

**What was run.** All 17 tests of `shell` here; all of `globe` on a machine of GitHub; the five that this task has changed there once more in their last version, all green. In the run on GitHub two tests of `shell` that belong to T-267 and T-268 were red
("the second touch of a quick finger", "words that a browser writes"), here they are green. `npm run check` as a whole has not been run, only `ui/notes`, `ui/words`, `threads`, types, biome and the backlog.

**Look at first:** `.shots/shell/a-long-note*.png` and `.shots/globe/dusk-note.*.png`.
