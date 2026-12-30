---
id: T-269
title: Make the film of 25 seconds with one command, from the real game, picture by picture
phase: 4
tier: opus
size: M
area: tools
status: taken
since: 2026-12-30 14:47
by: 2026-12-30-a
needs: [T-113]
files: [e2e/store/film.ts (new), e2e/store/scenes.ts (new), e2e/store/mix.ts (new), e2e/store/film.film.ts (new), tools/test/film.test.ts (new), docs/store/PICTURES.md, docs/store/README.md, .github/workflows/film.yml (new), package.json]
verify: npx vitest run --project tools film && npm run typecheck
parts: []
---

## Goal
Whoever hears of this game wants to see it move, and people decide without sound and within seconds. A film that somebody records by hand is old after the next release. This task makes it from the game itself: the eight scenes of `docs/store/PICTURES.md` 3, with the lines of the listing, the sounds
that the game really plays at these moments, in English and in Spanish, upright and wide.

## Read first
- `docs/store/PICTURES.md` 1 and 3: the rules, the table of the 25 seconds and the sizes; boxes `both.overlays` in `LISTING_EN.md` and `LISTING_ES.md`
- What T-113 has built: the eight states (`e2e/store/eight.pictures.ts`) and `boxes.ts`. Six of the eight scenes begin in one of those states
- `apps/mobile/src/stage/clock.ts`, `loop.ts` (a picture counts for a tenth of a second at the most) and `services/shared/mixer.ts` (which file is played, how loud, which music goes under another one)

## What is there already
- The browser version draws with the same 3D engine as the phone (ADR 001), on a machine without a graphics card about one picture in a second. So nothing can be recorded while it runs: time has to stand still between two pictures
- Playwright 1.63 has `page.clock`: after `install()`, `Date`, `performance.now`, `setTimeout` and `requestAnimationFrame` go on only with `runFor(ms)`. The engine, Reanimated and our own `loop` all live from these four
- `window.__game` (`apps/mobile/src/debug/controls.ts`) sets the time of day, the town, who waits where, quality and language. Hands for the meeting: `e2e/support/meet.ts`
- 260 sounds and pieces of music, made by our own factory, so nothing has to be cleared: `build/assets/audio/*.m4a`, loudness in `index.json`. ffmpeg is needed for them anyway

## Decisions
| Question | Decision | Why |
|---|---|---|
| Film a phone, as PICTURES.md says? | No. Picture by picture from the browser version; a person holds a real phone beside it once per release | Same engine and models; everybody can make it again, in both languages, without a phone and a tripod |
| For which place? | The page on YouTube (Google Play takes the link), the press, our own page. For the App Store only after the owner has compared it with a real iPhone: Apple wants recordings of the app on a device | Apple says no to films that show something else than the app |
| Scene 7, the kitchen with the camera | Until somebody has filmed it: a friend follows the keeper through the garden, same line | "Some follow you home" is true there, too. No invented kitchen, no picture of a stranger's home |
| Cuts | Soft cross-fades of 0.3 s, no zoom, no flash, no shaking, no countdown | Rule 7 of the house, and children with a sensitive eye |

## Steps
1. **`film.ts`:** `take(page, seconds, act)`: `page.clock.install()`, then for each of 30 pictures per second `runFor` (33, 33, 34 ms) and a picture through CDP (`Page.captureScreenshot`, JPEG 95), numbered files. `act(ms)` moves the fingers in the time of the film. Wait for the models **before** the clock stands
   still; loading ends in real time. Prove it first with one scene: the lantern of the first screen, one second, small. When the engine does not follow the clock, replace the four functions with `addInitScript` before the app is loaded.
2. **`scenes.ts`:** the eight scenes as data: seconds, the state, the acts, line, where the still picture for the store is (second 17). Lines come from the boxes, never from this file.
3. **`mix.ts`:** listen to the mixer while the film is taken (a wrapper around `play`, `music` and their volumes in the harness, with the time of the film) and put the real files at these moments with ffmpeg. The table in PICTURES.md has the wishes that the game does not fulfil by itself: a second of silence before the
   colours come, the chord when both lights meet. At most -14 LUFS, true peak -1 dB.
4. **The lines** lie in the quiet band of T-113, in Baloo 2, and stay for at least 1.8 seconds. A film without sound has to tell the same story.
5. **`npm run store:film -- --language=es`** makes `.data/store/<version>/<language>/film/`: `upright.mp4` (886 × 1920, 30 pictures per second, H.264 High, AAC stereo 256 kbit), `wide.mp4` (1920 × 1080, the app in the middle, a calm globe out of focus left and right), `still.jpg`, and `small.mp4` below 8 MB for messengers.
6. **`film.yml`**, by hand and with `[film]` in a commit message: one machine for each scene, then one that puts them together. A second of film needs about a minute of a machine without a graphics card.
7. Bring PICTURES.md 3 and `docs/store/README.md` up to date.

## Easy to get wrong
- No price, no date, no name of a child, no debug tab at the edge, never the streets of a real home (`g.place(400)`, the invented town)
- `Date.now` is asked while the scene is built, too: set the time of the day of the game **after** the clock stands still, or the light jumps in the first picture
- A sound that is loaded but not played yet, and the voice that reads aloud, are not part of the mix. The voice of a browser is not the voice of a phone: switch reading aloud off
- Two scenes with the same music sound like one when the music goes on beneath them. Cut the music at the bar, not at the picture
- Look at it once without sound, once with closed eyes, and once on a real phone at arm's length

## Done when
- [ ] One command makes all files for one language, and twice in a row the same pictures (compare the fingerprints of three of them)
- [ ] Somebody who does not know the game has seen it and says in one sentence what one does there
- [ ] Every line is readable for as long as it takes to read it aloud slowly, in both languages, on a phone
- [ ] Tests: the scenes fill 25 seconds without a gap, every line of the boxes is used once, no scene is longer than its line needs, loudness and size of the files
- [ ] `npm run check` is green

## Where it stands
Just started.
