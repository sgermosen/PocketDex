---
id: T-022
title: Show the frame for screens over the 3D picture in the gallery, and leave more room for the picture
phase: 1
tier: sonnet
size: S
area: app
status: done
needs: [T-021]
files: [apps/mobile/src/stage/OnStage.tsx, apps/mobile/src/stage/on-stage.ts, apps/mobile/test/stage/on-stage.test.ts, apps/mobile/src/features/gallery/Gallery.tsx, apps/mobile/src/features/gallery/pages/Frame.tsx (new), apps/mobile/src/features/outing/Campfire.tsx, e2e/on-stage.spec.ts (new)]
verify: npx vitest run --project mobile stage/on-stage && npm run e2e -- on-stage outing
parts: []
---

## Goal
About twelve screens lie over the 3D picture: globe, encounter, campfire, garden, creature, wardrobe, photo, the Cheer-Offs... `OnStage` is their common frame, so that screens that are built at the same time look like one game. It was
built together with the globe. What is missing: a place where everybody can see all its parts, a proof that it holds with long texts and that touches reach the picture, and the campfire, which is older and does the same by hand. **The
earlier this is done, the fewer screens have to be looked at again.**

## Read first
- `docs/guides/ADD_A_SCREEN.md` section 8: what each part of `OnStage` is for. `docs/UX_BLUEPRINT.md` section 1, rules 1 and 3
- `apps/mobile/src/stage/OnStage.tsx`, `on-stage.ts` (`frameOf`), `hooks.ts` (`useStage`), `freeArea` in `apps/mobile/src/stage/camera/shots.ts`
- `apps/mobile/src/features/outing/Campfire.tsx`

## What is there already
- `OnStage { scene, title?, icon?, onBack?, backSign?, action?, under?, side?, panel?, footer?, instead?, children?, testID? }`. It measures header, panel and footer, and hands `covers` to the camera in steps of 40 points, so that a bubble with
  one more line does not move the picture. A part that has gone keeps its last size as the best guess for its return. Notes come in below `under` (`useNotesBelow`)
- `freeArea` never gives the subject less than a quarter of the screen. So whatever is covered beyond that hides the subject itself
- `useRoom()`: `top` = HUD (80) or 0, `bottom` = tab bar with the safe edge, or 0
- `on-stage.test.ts` tests `frameOf`. Gallery pages with `whole: true` get the whole screen. `e2e/outing.spec.ts` plays the campfire

## Steps
1. **Room for the picture.** `panelMost` is half of the whole height without the footer. With HUD, header, tab bar and footer a full panel then leaves 30 points of the picture at 320 x 568 and about 90 at 390 x 844: enough for the short
   texts of today, not for large letters. Take half of what is left between header and footer: `Math.max(LEAST_PANEL, Math.round((height - top - head - bottom - foot) / 2))`. That leaves about 95 and 210 points. Two numbers of the test
   change with it: 338 becomes 220, 590 becomes 493. Add: the picture keeps at least 90 points at 320 x 568 with everything that the shell can show.
2. **Gallery page `frame`** (`whole: true`): scene `showcase` with a creature, `under`, three `side` buttons, a panel that a button makes short, long and empty, `footer`, `instead`.
3. **The campfire** changes over to `OnStage`: `Swiper` and home button = `footer`, `GoodNight` stays above everything. Take its pictures before and after and compare. `Handshake.tsx` keeps its own layout: two places for thumbs and the
   light that runs between them. Other screens that use `useStage` by hand (`grep -rn "useStage(" apps/mobile/src/features`): only when their task is `done`.
4. **`e2e/on-stage.spec.ts`**: the three panels at `small`, `phone` and `tablet`, and left-handed. One test with `stage: true`: in the free middle `document.elementFromPoint` finds the testID `stage-touch` (it exists only with the 3D
   view), on the panel it does not.

## Easy to get wrong
- A sleeping screen gets no layout and must not end its wish by hand: `useStage` does that
- `side` never lies over the panel, and with `leftHanded` it changes its side, but the header stays as it is
- If 90 points are not enough for a screen, its texts are too long, not the frame too small
- Do not turn `OnStage` into a second `Page`: no lists, no tabs, no `ground`. Whoever needs a list takes `Page`, or a tray (T-028)
- T-032 changes `Campfire.tsx` as well: not at the same time, the order does not matter

## Done when
- [x] The gallery shows the frame in all states of step 4, and the pictures were looked at
- [x] The campfire uses the frame, and its pictures are as good as before
- [x] `npm run check` is green (on GitHub, commit `d0b84dd`: types, privacy and 3,858 of 3,863 tests; the red ones were of T-046, of T-109 and of three tests that are repaired now)

## Where it stands
**Works:** all steps. Gallery page `frame` (`frame/long` begins with a long panel) with buttons for the HUD and the tabs, for somebody who talks and for a note · `e2e/on-stage.spec.ts`: 4 passed, one of them with the 3D picture ·
`e2e/outing.spec.ts`: 7 passed, pictures of the campfire looked at · unit tests of `frameOf` with the measures of the real parts · guide, section 8.

**Missing:** nothing.

**Looked over by a second pair of eyes on 30 December:** all states on the small phone, the phone and the tablet, in both languages, with the left hand and with large letters. Nothing to repair in the frame. On phones of 320 points the round buttons may lie on a
creature of the 3D picture when they need two columns; since 05:08 UTC the camera makes room for them (`coveredBeside` in `stage/on-stage.ts`, by the other account).

**Decisions**
- Border and gap of the panel (15 points) count as a part of the panel, and the shortest panel shows exactly four lines (128). With the numbers of step 1 the picture had 83 points on the smallest phone instead of 90: header and footer are higher
  than the test had guessed. It now uses what the browser test has measured.
- **A long panel ends softly**, inside of its seam (`SoftEdges`, new in the UI kit; `Page` and `LongList` have it, too). A line that was cut in half across the thread looked broken, and nobody would have pulled.
- **`instead` gets smaller by itself** when the middle is low. Small phones have the lowest middle, and they are the ones without a 3D picture. Screens need no calculation of their own for it.
- **`instead` makes room for the round buttons** (repaired on 30 December, `drawingOf` in `stage/on-stage.ts`): on a phone of 320 points two or three columns of them lay on the drawing, at worst nearly the whole of it was hidden. It moves only as far as it
  has to, and one column on a normal phone changes nothing. The 3D picture does not move: there the buttons lie on the landscape.
- **Titles:** the empty corner beside a short title gives way when the title needs it. "The frame" with a picture was cut to "The fra..." at 320 points.
- **Notes come in where the top is really free:** `OnStage` tells it always, not only with `under`. At the campfire of a small phone a note lay on the title of the only card.
- The free middle of the gallery page is drawn with a dashed line, so that everybody sees what the camera has.
