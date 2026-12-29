---
id: T-113
title: Make all pictures for the store pages with one command, in both languages and every size
phase: 4
tier: sonnet
size: M
area: tools
status: open
needs: [T-033, T-053, T-074, T-075]
files: [e2e/store/playwright.config.ts (new), e2e/store/eight.pictures.ts (new), e2e/store/shoot.ts (new), e2e/store/frame.ts (new), docs/store/boxes.ts (new), docs/store/check.ts, docs/store/PICTURES.md, docs/store/README.md, apps/mobile/assets/draw/store.mjs (new), .github/workflows/release.yml, tools/test/store-pictures.test.ts (new), package.json]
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
- Fonts: `node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf`. Transparent portraits of all creatures: `npm run preview -w @game/creature-factory -- soxolo --out <file> --size 1024`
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
2. **`e2e/store/playwright.config.ts`** spreads the base configuration, with `testMatch: '*.pictures.ts'`, a long timeout and three projects. `webServer.cwd` counts from the folder of the configuration: take `root` of `ports.mjs`.

   | Project | File | Points and scale |
   |---|---|---|
   | `iphone` | 1320 × 2868 | 440 × 956, 3 |
   | `ipad` | 2064 × 2752 | 1032 × 1376, 2 |
   | `play` | 1080 × 1920 | 432 × 768, 2.5 |
3. **`shoot(game, number)`**: the band takes 17 % of the height, the app gets a window of the rest (`setViewportSize`), language by language. `g.quality('high')`, `settled()`, picture; then `frame()` puts the line and the picture on one page and photographs it in the exact size, as PNG without transparency. `frame.ts` is pure where it can be (sizes, line break into at most two lines, contrast of at least 4.5) and has its test. Line and picture come from the same list, so number and text cannot be mixed up.
4. **The eight states**, one test each. The invented town (`await g.place(400)`), nicknames only from `nickname()`:
   1 `encounter` with Soxolo in its colours · 2 `globe` at 17:30, two around, one well · 3 `campfire` at 20:30, four friends · 4 _Feel_ with Creakle · 5 the ribbon as a duet, stopped in the middle (like `drawDuet` in `support/meet.ts`, without lifting the fingers; the two points of light are the only thing that is drawn on top) · 7 `await g.festival('home-lights')`, its poster · 8 `safety` of a child in a real family (`signUp`, `addKid`), purchases off.
   Picture **6 is a photo of a real kitchen** by a person: the script takes `.data/store/kitchen.png`, frames it, and says clearly when it is missing.
5. **For the testers of Apple**: one picture per product, the family store with this offer on screen (`apple-review/<product>.png`, English is enough).
6. **`apps/mobile/assets/draw/store.mjs`**: the graphic 1024 × 500 of PICTURES.md 4 (globe of the icon in the middle on a doormat, Soxolo's portrait from the left out of the Mist, a big and a small pair of rubber boots on the right, drawn as SVG) and the icon as 512 × 512.
7. **Notes for the testers.** `check.ts --release` also compares every text in quotes of the boxes `apple.review` and `google.access` with the texts of `packages/i18n/src/en`, and the way *"Family tab > teacup > Family store"* with the names of these buttons. A tester who does not find a button sends the app back.
8. `npm run store:pictures` (all) and `-- --project=iphone -g 3` (one). In `release.yml`, when it is started by hand, a job makes them and keeps them as artefact `store-pictures`.
9. Bring PICTURES.md up to date: how it is done, the iPad, which two things a person still makes (picture 6, the video).

## Easy to get wrong
- Rules of the stores that a script cannot smell: no price in a picture (picture 8 has none, look at 7), no word that names children in the line, no debug panel, no letters of another language. The picture for the testers does show prices, it is never public
- Picture 1 is the joke. Soxolo's moment must be readable at the size of a thumbnail (about 130 points wide): look at all of them once in that size, side by side
- The 3D picture takes ten seconds and more per scene without a graphics card, at three pixels per point much more: one worker, no short timeouts
- Guests who are children sleep from 20:00: picture 3 is played by a grown-up
- Not our choice of language: the Spanish set shows the app in Spanish, with the lines of `LISTING_ES.md`
- Folding phones (three more shapes from April 2027) belong to T-118. Keep the table of projects easy to extend

## Done when
- [ ] `npm run store:pictures` makes 3 × 2 × 8 pictures (one framed as "missing" until somebody has taken the photo), 7 for the testers, graphic and icon, all in the exact size
- [ ] You looked at every one of them, in full size and as a thumbnail, and at the graphic at 200 points of width
- [ ] A wrong button name in REVIEW_NOTES.md makes `npm run store:check -- --release` fail (test it by hand once)
- [ ] `docs/store/README.md` 7, step 5 names the command. `npm run check` is green
