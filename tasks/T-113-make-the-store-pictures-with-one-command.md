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
- [ ] `npm run store:pictures` makes 3 × 2 × 8 pictures (one framed as "missing" until somebody has taken the photo), 2 × 3 for folding phones, 7 for the testers, graphic and icon, all in the exact size
- [ ] You looked at every one of them, in full size and as a thumbnail, and at the graphic at 200 points of width
- [ ] A wrong button name in REVIEW_NOTES.md makes `npm run store:check -- --release` fail (test it by hand once)
- [ ] `docs/store/README.md` 7, step 5 names the command. `npm run check` is green

## Where it stands
**Seen from outside (08:26 UTC, the first run on GitHub, 52705246393):** the part for folding phones is red, only because that machine draws 1,680 points by hand and we do not wait long enough. Two places:
- `shoot.ts:143`: `page.screenshot({ timeout: 180_000 })` was not enough for *2 · the globe* (`fold-square`). There `PATIENCE` is 3 on GitHub and belongs into that number
- `eight.pictures.ts:176`: `everythingOnStage({ longer: 2 })` waits 40 seconds times 3, not enough for *4 · how it feels* (`fold-book`). `seconds: 150`, as in *2 · the globe*, is a safe number for every motif
- *3 · the campfire*, the products for the testers, the graphic and the icon were made. The parts for iphone, ipad and play are still drawing after 30 minutes: their answer comes here

(30 December, 07:10 UTC) **Built, being made beautiful.** `npm run store:pictures` makes all of it; with `STORE_DRAFT=1` small and quick. States: `e2e/store/eight.pictures.ts`, testers + graphic: `rest.pictures.ts`, frame and sizes: `frame.ts`,
fingers on the camera: `camera.ts`. Button names in the notes: `docs/store/buttons.ts` (a wrong one was tried by hand: the check fails). Documents are up to date.

**In `release.yml` since 07:16 UTC** (put in by the lead): the job `pictures`. It runs when somebody starts the release by hand, or when a commit says `[rehearse-release] [store pictures]`. The next rehearsal proves it.

**Seen from outside** (2026-12-29-a, T-099, 08:43 UTC): `npm run check` stops at its lint since your save of 08:36 UTC, for everybody: `e2e/store/shoot.ts:136` assigns inside of an expression (`noAssignInExpressions`). Two lines in braces are enough: `eyes = await game.page.context().newCDPSession(game.page);` and `cameras.set(game.page, eyes);`
