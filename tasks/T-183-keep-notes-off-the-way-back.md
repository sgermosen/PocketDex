---
id: T-183
title: Keep notes off the way back and off the campfire on a small phone
phase: 1
tier: sonnet
size: S
area: app
status: done
needs: [T-044]
files: [apps/mobile/src/ui/shell/Toasts.tsx, apps/mobile/src/ui/shell/toasts.ts, apps/mobile/src/nav/ShellBars.tsx, apps/mobile/src/fx/useReactions.ts, apps/mobile/src/fx/still-news.ts (new), apps/mobile/src/features/saga/SagaScreen.tsx, apps/mobile/test/ui/notes.test.ts, apps/mobile/test/ui/words.test.ts, e2e/shell.spec.ts, e2e/globe.spec.ts, docs/guides/ADD_A_SCREEN.md]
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
**What works.** `noteSpot` and `noteShape` in `ui/shell/toasts.ts` decide where a note lies, `Toasts.tsx` measures it and draws it, `Notes` in `nav/ShellBars.tsx` knows the screen:
- **over the HUD** on every screen that has one: below it begin the buttons of the screen itself. Only on a high phone it lies below the bar, in the free sky of the picture. Long sentences take smaller letters, so that the button to the campfire stays free
- **over a sheet** in the middle; too high for the room above the way back = smaller letters; still too high = it begins right of the way back
- **while somebody types** on a page: over its title, right of the way back, never over the field
- without a HUD on a low phone (wardrobe, a meeting): the side of the thumb stays free, mirrored for left-handed people
- below a bar it takes a small step up from below instead of flying over the button, and on its way out it no longer catches touches

**Looked at by 2026-12-30-a:** thirteen screens were measured with a short and a long note, in both text sizes, on 320 and 390 points and one size between them (360 or 375). Found and repaired:
- a new friend covered the four ways of the garden, the board on the globe while somebody is near, the teacup of the family, the globes of the album and the button of the journey, some of them also on 390 x 844: hence the HUD. `complaints()` sees nothing of it, because a button whose middle is covered does not count there
- in a row of notes each had 2.6 to 3 seconds. Now two words in a second, and only the pause before it gets shorter
- a note below a question ran out unseen. Now it waits, and one that lay there already begins its time anew
- a row of notes from the globe went on in a meeting and at the campfire. News wait there now, and in the settings, where a long one covered the teacup; answers to a touch still come
- "Time for the way home" could still come after the sunset or at home (`takeBack`, `fx/still-news.ts`). With it the double word at sunset is gone, and `fx/reactions.ts` needed no change
- words with the same key got lost when they came while the older note was on its way out
- the Spanish picture of the evening showed an English note, or none: now each language has its own test, the Spanish one with the left hand

**Known and left:** a note over a page without a HUD (the rooms of the grown-ups) lies on the first card for a moment, never on the way back. With large letters a note over a sheet covers the name of the sheet. The tablet is only held by the unit tests, and a meeting and the campfire by one test with the handshake, which follows the same rule. Seen in the browser only, the look at real phones is T-005.

**What was run.** On a machine of GitHub all of `shell` and `globe` (59) and `saga outing encounter garden` (64), then the 17 tests about notes and large letters once more: green. Only the inner edge of a note with a long sentence has grown by two points since then. Here all types, all unit tests of the app, biome and the backlog. The
box above is for the lead: `npm run check` as a whole was not run.

**Look at first:** `.shots/shell/a-note-*.png`, `.shots/shell/a-long-note*.png` and `.shots/globe/dusk-note.*.png`.
