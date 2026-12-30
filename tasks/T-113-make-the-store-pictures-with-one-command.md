---
id: T-113
title: Make all pictures for the store pages with one command, in both languages and every size
phase: 4
tier: sonnet
size: M
area: tools
status: taken
since: 2026-12-30 06:16
by: 2026-12-30-a
needs: [T-074, T-075]
files: [e2e/store/playwright.config.ts (new), e2e/store/eight.pictures.ts (new), e2e/store/shoot.ts (new), e2e/store/frame.ts (new), e2e/store/camera.ts (new), e2e/store/rest.pictures.ts (new), docs/store/boxes.ts (new), docs/store/buttons.ts (new), docs/store/check.ts, docs/store/PICTURES.md, docs/store/README.md, docs/ROADMAP.md, apps/mobile/assets/draw/store.mjs (new), .github/workflows/release.yml, tools/test/store-pictures.test.ts (new), package.json]
verify: npx vitest run --project tools store-pictures && npm run store:check && npm run typecheck
parts: []
---

## Goal
Both stores want eight pictures per language and size, and they must show **the version that we send**. By hand that is a day of work before every release, so after the second release nobody would do it any more and the pages would lie. This task turns `docs/store/PICTURES.md` into a script. Texts, products, age rating and notes for testers exist already (`docs/store/`).

## Read first
- `docs/store/PICTURES.md` 1, 2, 4 and 5 (rules, the eight pictures, graphic, icon); `both.captions` in `LISTING_EN.md` and `LISTING_ES.md`
- `e2e/playwright.config.ts`, `e2e/support/{game,journey,meet,family,stand}`: phones, prepared states, hands
- `apps/mobile/src/debug/controls.ts` (`setTime`, `place`, `call`, `well`, `festival`, `quality`)
- `apps/mobile/assets/draw/{art,render}.mjs`: how the icon is drawn

## What is there already
- The browser version draws with the **same 3D engine, models and screens** as the phone (ADR 001), so its pictures are pictures of the app. It has no clock, battery or notifications at the top, which the rules ask for anyway
- `docs/store/check.ts` reads the boxes of the listings (```` ```text both.captions ````) with a function `boxes(file)` that runs only inside of this script
- Fonts: `node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf`. Transparent portraits of all creatures, 512 × 512: `build/assets/creatures/<id>.webp`, made by `npm run assets:creatures`
- `globe`, `NIGHT`, `AFTERNOON` are exported by `art.mjs`; the icon is 1024 × 1024
- `npm run e2e` runs only `*.spec.ts`, so files named `*.pictures.ts` stay out of the daily tests

## Decisions
| Question | Decision | Why |
|---|---|---|
| Simulators, as PICTURES.md says, or the browser version? | The browser version. A person then holds a real phone beside the eight pictures once per release | Same engine; runs everywhere in a few minutes, in both languages, without a Mac. A simulator has neither our lights nor our speed either |
| iPad | **Yes, a third set.** PICTURES.md says "today it does not", but `app.config.ts` has `supportsTablet: true`, and then Apple does not take the version without pictures of 13 inches | Every screen task looks at `tablet` anyway |
| Text over the picture or above it? | Above, on a quiet band in the colours of the time of day; the app below in its own shape. Nothing covered, cut or stretched | "Home button fully visible" (picture 3) |
| In git? | No. They are made again for each version and lie in `.data/store/<version>/<language>/<store>/1.png` | 48 large files per release |

## Steps
1. **`docs/store/boxes.ts`**: move `boxes(file)` there, `check.ts` imports it.
2. **`e2e/store/playwright.config.ts`** spreads the base configuration, with `testMatch: '*.pictures.ts'`, a long timeout and one project per shape. `webServer.cwd` counts from the folder of the configuration: take `root` of `ports.mjs`.

   | Project | File | Points and scale |
   |---|---|---|
   | `iphone` | 1320 × 2868 | 440 × 956, 3 |
   | `ipad` | 2064 × 2752 | 1032 × 1376, 2 |
   | `play` | 1080 × 1920 | 432 × 768, 2.5 |
   | `fold-square`, `fold-book`, `fold-closed` | 1680 × 1680, 1680 × 2240, 1200 × 1920 | 840 × 840 and 840 × 1120 with 2, 400 × 640 with 3. One picture each: 2, 4 and 3. Google wants them from April 2027 |
3. **`shoot(game, number)`**: the band takes 17 % of the height, the app gets a window of the rest (`setViewportSize`), language by language. `g.quality('high')`, `settled()`, picture; then `frame()` puts the line and the picture on one page and photographs it in the exact size, as PNG without transparency. `frame.ts` is pure where it can be (sizes, line break into at most two lines, contrast of at least 4.5) and has its test. Line and picture come from the same list, so number and text cannot be mixed up.
4. **The eight states**, one test each. The invented town (`await g.place(400)`), nicknames only from `nickname()`:
   1 `encounter` with Soxolo in its colours · 2 `globe` at 17:30, two around, one well · 3 `campfire` at 20:30, four friends · 4 _Feel_ with Creakle · 5 the ribbon as a duet, stopped in the middle (like `drawDuet` in `support/meet.ts`, without lifting the fingers; the two points of light are the only thing that is drawn on top) · 7 `await g.festival('home-lights')`, its poster · 8 `safety` of a child in a real family (`signUp`, `addKid`), purchases off.
   Picture **6 is a photo of a real kitchen** by a person: the script takes `.data/store/kitchen.png`, frames it, and says clearly when it is missing.
5. **For the testers of Apple**: one picture per product, the family store with this offer on screen (`apple-review/<product>.png`, English is enough).
6. **`apps/mobile/assets/draw/store.mjs`**: the graphic 1024 × 500 of PICTURES.md 4 (globe of the icon in the middle on a doormat, Soxolo's portrait from the left out of the Mist, a big and a small pair of rubber boots on the right, drawn as SVG) and the icon as 512 × 512.
7. **Notes for the testers.** `check.ts --release` also compares every text in quotes of the boxes `apple.review` and `google.access` with the texts of `packages/i18n/src/en`, and the way *"Family tab > teacup > Family store"* with the names of these buttons. A tester who does not find a button sends the app back.
8. `npm run store:pictures` (all) and `-- --project=iphone -g 3` (one). In `release.yml`, when it is started by hand, a job makes them and keeps them as artefact `store-pictures`.
9. Bring PICTURES.md up to date: how it is done, the iPad, which two things a person still makes (picture 6, the video). In `docs/ROADMAP.md` 5 the row about folding phones keeps what is left: Android 17 as target in August, and one look at a real one. That is T-170.

## Easy to get wrong
- **The first friend is called Dozibel, in Spanish Despertarde,** since 30 December, 07:00 UTC (sleeping plush animals have the old name). Pictures that are older show the old one
- Rules of the stores that a script cannot smell: no price in a picture (picture 8 has none, look at 7), no word that names children in the line, no debug panel, no letters of another language. The picture for the testers does show prices, it is never public
- Picture 1 is the joke. Soxolo's moment must be readable at the size of a thumbnail (about 130 points wide): look at all of them once in that size, side by side
- The 3D picture takes ten seconds and more per scene without a graphics card, at three pixels per point much more: one worker, no short timeouts
- Guests who are children sleep from 20:00: picture 3 is played by a grown-up
- Not our choice of language: the Spanish set shows the app in Spanish, with the lines of `LISTING_ES.md`
- Whether the screens work on an opened folding phone is tested in T-104. Does a picture look empty in the square shape? Then repair the screen, not the picture

## Done when
- [x] `npm run store:pictures` makes 3 × 2 × 8 pictures (one framed as "missing" until somebody has taken the photo), 2 × 3 for folding phones, 7 for the testers, graphic and icon, all in the exact size
- [ ] You looked at every one of them, in full size and as a thumbnail, and at the graphic at 200 points of width
- [x] A wrong button name in REVIEW_NOTES.md makes `npm run store:check -- --release` fail (test it by hand once)
- [ ] `docs/store/README.md` 7, step 5 names the command. `npm run check` is green

## Where it stands
(30 December, 13:10 UTC) **Built.** `npm run store:pictures` makes 3 sets of eight in two languages, three shapes for folding phones, seven products for the testers of Apple, graphic and icon. All 63 files were made in their exact size on the shared machine, in
several turns and not in one single run. Picture 6 stays `6-is-missing.png` until a person puts a photo into `.data/store/kitchen.png` (T-005 has the phones).

- **States:** `e2e/store/eight.pictures.ts`, testers and graphic: `rest.pictures.ts`, frame and sizes: `frame.ts`, two fingers for the camera: `camera.ts`, the photo itself: `shoot.ts`
- **Repaired after the first run on GitHub** (52705246393, all four parts red because we did not wait long enough): everything is played with one pixel per point and only the photo is taken with all of them, every wait counts with `PATIENCE`, and the
  3D picture gets 300 seconds. **Not proven there yet**: the next rehearsal of the release (T-173) has to show it, a commit that says `[rehearse-release] [store pictures]` starts it
- **Look at this first:** pictures 1, 2 and 4 of every set. In 2 the camera follows the nearest creature: whoever moves somebody in `AROUND` moves the camera too. In 4 the Mist drifts, and the photo waits until the face is free: the list says "the Mist is away", or "STILL THERE" when it was not lucky
- **Seen and not explained:** once in twenty-four photos of the globe the whole scene stood there black, without its light, and was fine a second before and after (`globe`, 1320 pixels wide, 12:22 UTC). The photo is now proven by a second one. Whether
  families can see that flicker belongs to the stage (`stage/look/Weather.tsx` sets the light), not to this task
- **Still open in "Done when":** every picture was looked at on sheets, 400 to 900 pixels wide, and one set per language as thumbnails, the graphic at 200 points. Not every one was opened at 1:1. `npm run check` was not run for this task.
  The weakest picture is `es/ipad/4.png`: some Mist lies over one eye
- **Button names** in the notes for the testers: `docs/store/buttons.ts`. A wrong one was tried by hand on 30 December: `npm run store:check -- --release` failed
- The job `pictures` stands in `release.yml` since 07:16 UTC (put in by the lead)

**Seen from outside** (30 December, 14:13 UTC), because `docs/ROADMAP.md` is in the list of this task: section 6 says Portuguese is T-010 to T-018 and "nine tasks". Since today it is T-010 to T-018 and T-302 to T-306 (festivals, two parts of the interface, legal texts, opening it), so fourteen for every language.
