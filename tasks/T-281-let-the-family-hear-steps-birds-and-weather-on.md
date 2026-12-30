---
id: T-281
title: Let the family hear steps, birds and weather on the way
phase: 2
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 10:26
by: 2026-12-29-a
needs: []
files: [apps/mobile/src/stage/globe/Walkers.tsx, apps/mobile/src/stage/globe/Trail.tsx, apps/mobile/src/features/globe/GlobeScreen.tsx, apps/mobile/src/features/globe/use-walk-sound.ts (new), apps/mobile/src/services/shared/walk-sound.ts (new), apps/mobile/test/walk-sound.test.ts (new), apps/mobile/src/services/shared/mixer.ts, packages/sound-factory/README.md, apps/mobile/test/mixer.test.ts, apps/mobile/src/stage/globe/sound.ts (new), apps/mobile/test/support/voice.ts (new), packages/sound-factory/src/effects/weather.ts, packages/sound-factory/test/effects.test.ts, apps/mobile/src/services/create.ts, apps/mobile/src/services/harness/diary.ts, e2e/globe-sound.spec.ts (new), e2e/bag.spec.ts, docs/guides/ADD_A_GLOBE.md, apps/mobile/README.md, apps/mobile/src/services/phone/audio.ts]
verify: npx vitest run --project mobile walk-sound mixer
parts: []
---

## Goal
Ten sounds for the walk are finished, are in every app, and nobody has ever heard them: five kinds of footsteps and five kinds of weather. On the globe there is only music.
After this task the way sounds like a way: quiet steps on what lies below, birds in the morning, crickets in the evening.

## What is there already
- `packages/sound-factory/src/ids.ts`: `footstep-grass`, `-path`, `-wood`, `-snow`, `-puddle` (four versions each, a third of a second) and the loops `weather-wind`, `-rain`, `-birds`, `-crickets`, `-snow` (20 to 28 seconds, made very quiet). `grep` finds none of them in `apps/mobile/src`
- `services.audio.play(id, { volume, rate })` and `services.audio.loop(id, { volume, rate })`, which returns `{ set, stop }`: `apps/mobile/src/services/shared/mixer.ts`. An example with fading: `features/encounter/use-mist-sound.ts`
- When the keeper walks: `now.walking` in `stage/globe/follow.ts`, used by `KeeperOutside` in `stage/globe/Walkers.tsx`. A stride of the walk takes 0.72 s, two steps (`stage/keeper/moves.ts`). The prints of the feet are in `Trail.tsx`
- Time of day and weather of the picture: `stage/look/moods.ts` `outdoors()`. Its falling snow, rain or light is `air`

## Steps
1. A pure module `walk-sound.ts`: which footsteps for which ground, which loop for which globe, time of day and air. Birds at dawn and by day, crickets at dusk and at night, wind on the edge, snow in Snowdrift Lane, rain when it rains in the picture. Never more than one loop beside the music.
2. The hook `use-walk-sound.ts` in `GlobeScreen.tsx`: fades the loop in within two seconds and out when the screen is covered, the app is put away or a meeting begins.
3. Steps: one sound per foot, only while the keeper really moves in the picture and only on the globe. Quieter than any answer to a touch.
4. Wood on the ground of Dreamlight Library and Echo Attic, puddles in Puddle Harbor, snow in Snowdrift Lane, the path otherwise; grass away from a way, if that is known without a new question to the map.
5. Tests for every globe and every time of the day: the sound exists, and silence when the volume of the sounds is 0.

## Notes of the lead (30 December, 10:35 UTC)
- T-280 gives every globe a ground of its own (quilt, boards, lawn, ...), as one word in the theme. If it is there when you begin, the sound of a step comes from that word and not from a list of globes: a new globe then sounds right by itself
- On a quilt a step is soft: `footstep-grass` played lower and quieter is closer than `-path`. Try it with your ears closed to what it is called

## Easy to get wrong
- **Ears belong to the street.** Nothing here may sound like a car, a bell or a voice, and nothing gets louder while people walk. No sound asks for attention
- The mixer plays the same sound at most three times and has 14 voices for everything: a step that finds no voice is left out and never waits
- A loop that was opened before the first touch may start only later (`mixer.ts`). Test it in the browser after opening the app in the middle of an outing
- No step while the phone lies in the pocket: with a dark screen the app does nothing (T-039, battery)
- The buttons of headphones belong to the music of the family (T-275)
- What is heard must not say where somebody is: no log, no report

## Done when
- [x] `grep -rn "footstep-\|weather-" apps/mobile/src` finds all ten, and a test fails when one is no longer played
- [x] On the globe there is one loop at most, and none after the screen was left (test)
- [x] Sounds off in the settings means silence, also for steps
- [x] `npm run e2e -- globe` is green

## Where it stands
**17:25 UTC, 30 December: finished, with the second pair of eyes.** What it found and repaired stands at the end of this page, under *The second look*.

**16:10 UTC, 30 December: finished. Built, tuned by measuring, recorded from the browser and measured there again, and all browser tests of the globe are green.** The very next step is the second pair of eyes: play it, and then say `done`. Only people with a real phone can do number 9.
1. Done: `services/shared/walk-sound.ts` (pure: tables, edge, fader, feet, and a clock for the flat globe), `stage/globe/sound.ts` (the one instance), `features/globe/use-walk-sound.ts` and its line in `GlobeScreen.tsx`, the feet in `Walkers.tsx`, 20 tests in `test/walk-sound.test.ts`
2. Done: `mixer.ts`: a loop that was opened before the first touch starts with it, and comes back softly after a call; with the sounds switched off no loop runs (before, it went on at volume 0 and cost battery). 5 new tests
3. Done: **the wind sounded like a car that passes by**: it rose by 19 dB within six seconds and fell again, most of it below 800 Hz. It is a new recipe in `packages/sound-factory/src/effects/weather.ts`, and a test in `effects.test.ts` allows no weather to swell like that (the old wind has 17.7 dB there, the limit is 8, the new one has 3.7).
   The first repair had two narrow voices that howled (13 dB above everything around them, a ghost for a small child); now they are wide bands, and leaves flutter over them
4. Done: the volumes in `walk-sound.ts`, measured in the whole mix of every globe (music at 0.6 and sounds at 0.85, as on a new phone): music -22.5 LUFS, the loudest moment of a step -40 to -42, a loop over a minute -43 to -46. With both of them the whole is less than 0.15 dB louder than the music alone
5. Done: `e2e/globe-sound.spec.ts`, seven tests, all green here at 15:50 UTC. The browser itself is asked what it plays (`HTMLMediaElement.play` remembers its players), because the diary only knows what was asked for. They found one fault, repaired and with a test: a keeper that stands made steps, because its place was told once more.
   The diary of the pretend phone has the pages `loops` and `steps` (`services/create.ts`, `services/harness/diary.ts`); steps do not stand in `sounds`, because other tests count what is there
6. Done: `packages/sound-factory/README.md` and `docs/guides/ADD_A_GLOBE.md` say where the ten sounds are played, and what a new ground or weather needs
7. Done: "Seen from outside" in T-284 (festival particles) and in T-037 (the times of the glide)
8. Done: `npm run look -- globe` on a machine of GitHub: 55 of 55 green at 16:03 UTC (all files `*globe*` in `e2e`). The seventh test of `globe-sound` came after that save; the whole file is green here at 16:06 UTC, 7 of 7. All unit tests of the app (3325) and of the sound factory (173) are green, too
9. Nobody has heard it with ears yet: line H18 of the sheet for real phones in `apps/mobile/README.md` says what to do and what is right. Whether a loop goes on without a gap on a phone can only be heard there, too

Decided so far, with the reason:
- **The sound of a step comes from `theme.floor.pattern`** (T-280), as a `Record<GroundPattern, ...>`: a new pattern does not compile before somebody has said how it sounds. No list of globes. Lawn = grass, sand = puddles, boards and book pages = wood, drifts = snow, tiles with crumbs and the floor of the tent = path, quilt (and a globe without a floor, which is felt) = grass, lower and quieter
- **No step for a keeper on wheels.** The figure rolls (`ROLLING` in `stage/keeper/moves.ts`), feet would be wrong
- **A foot lands every 0.36 s**, because both keys of the clip `walk` (0.72 s) that have the body at its lowest are at 0 and at 0.5. The first one comes 0.36 s after the start
- **Every step stays below the quietest answer to a touch** (`feel.step`, a tap at 0.35: about -36 LUFS) and 17 to 20 dB below the music
- **The loop follows what is seen:** rain and snow are heard as long as they fall; otherwise wind close to the edge; otherwise birds while it is light, crickets as soon as the picture lights its lanterns, and in the little world that sleeps under the glass. Under the stars of Moonpage Library it is always night. The air comes from the theme and not from the mood: that one has fireflies in every sleeping globe, and crickets would sing in the snow
- **Two loops never overlap:** the old one goes in less than a second, then the new one comes in within two. The fader lives outside of React, because a screen that is covered is cleaned up at once and could not fade any more
- **Nothing at all while the family is too fast** (a veil lies over the picture), with a meeting, or under any sheet
- **The weather plays without a pause** and does not come and go: what is quiet and always there is forgotten after a minute, and every new beginning asks for attention
- **After the first touch, a call or a change in the settings the mixer brings a loop back softly** (`back` in `mixer.ts`), and it stops all of them at once when the app is put away. The hook needs no logic of its own for that
- **The wind is quieter by 3 dB at the factory** (-37 instead of -34): the old one was mostly silence between two cars, the new one is there all the time
- **Rain is turned down to 0.7:** it was the only sound that came through the music all the time
- **The flat globe has steps, too:** its keeper glides from place to place, and a clock takes a step every 0.36 s while it is on its way (the times are those of `STEP_MS` in `stage/flat/place.ts`, a file of T-037). With the battery saver it jumps, and then nobody walks.
  Slower than 0.42 m/s it makes no step, as in the 3D picture (`STARTS` in `stage/globe/follow.ts`): satellites wander a little while a family stands
- **By steps nobody comes closer to the glass than about 40 m**, because the figure turns round by itself (`SHORE_M` in `packages/globe/src/walk/steps.ts`). So the wind is heard for about a minute at the edge of a large globe, and hardly ever in the smallest one. That is meant so: a small globe would be nothing but edge
- **In the browser of an iPhone the faint sounds are left out** (`knowsOnlyFull` in `services/phone/audio.ts`). It is only about the page to try the game out (`npm run playable`): there an iPhone plays every sound with its full voice, whatever the page says, and crickets would be thirty times as loud as meant. Everything below a tenth of the full voice stays silent there.
  The app is never like that, and never asks. Taps are still louder there than they should be: T-324

**Seen from outside** (2026-12-29-a, 15:51 UTC, T-181). Four lines for `apps/mobile/src/features/globe/GlobeScreen.tsx`, which is yours (T-037 names it as well: whoever has it open). The screen stays there below the bag, so whom a child has touched on the map **before** it called a visitor stays chosen.
The panel goes on with "about 70 m away. A few steps closer." and has no button, while the visitor of the Cloud Ride stands right beside the keeper, and on a rainy day nobody can take those steps. Since today `around.ts` gives a visitor the first word, but a touch counts more, and it has to: only the screen knows which of the two came first. Below `const [chosen, setChosen] = ...`:

```tsx
  /** Whoever was called just now is the newest wish: what was touched before is forgotten. */
  const visitor = player.personal.findLast(({ atHome }) => atHome)?.id;
  useEffect(() => {
    if (visitor) setChosen(null);
  }, [visitor]);
```

Played with exactly these lines in the exported app of my own port: "right beside you", and *Say hello*. There is no lasting test for it yet. It needs somebody far away on the map, and who lives there is chosen by chance: on two of four starts nobody stood there.

### The second look (from 16:16 UTC)
- The verify command is green as it was handed over: 34 tests
- The ten sounds, measured in the built files (`apps/mobile/assets/generated/sounds`): the loudness is what the recipes promise, no tone howls in wind, rain or snow, no band below 1000 Hz swells like a car, and every loop closes without a jump
- Six of the seven browser tests were green at 16:21, the one about wheels was red by one step. The game is right: whoever gets up while the keeper still glides walks the rest. The test waits now until it has arrived
- Done (16:28 UTC): the four lines of T-181 stand in `GlobeScreen.tsx`. Their lasting test is "the visitor is the newest wish" in `e2e/bag.spec.ts`: red before, green now. Nothing in it is left to chance: it takes a seed of the day with which somebody lives 74 m north of the start, touches that one on the map, and then calls a visitor out of the real bag
- Attacked and held (16:32 to 16:48 UTC), with the players of the browser watched twenty times a second:
  - three monkeys with 234 actions in a row (pages, tabs, rain, snow, sounds to zero and back, the app put away in the middle of a fade, a meeting, another globe, the edge, home and out again): never two loops, never one on another page, with the sounds off or while nobody looks, and at the end the right one is back with its full voice
  - all eight globes by day and in the evening: every one has its own step, birds, crickets, snow as the table says
  - all ten files missing: no error, no flood of requests, the walk goes on. From the sofa: 42 steps on 35 m. Without the permission to count steps: birds and no steps. The clock over the quiet hours and midnight, and a page that dies in the middle of a fade: silent until the first touch
  - in the 3D picture: feet, a page above it, wheels and feet again in the middle of the way, the evening, the sleeping globe
  - each of the ten sounds taken out of a copy of `walk-sound.ts`: the lists of `walk-sound.test.ts` miss it every time
- By a simple model of the ear birds, crickets and wind come through the music in most seconds, steps nearly always. The files in the app are the built ones, and their gains, too
- A question that lies on the globe ("Go home now?") is no page: the birds go on under it. That is right, the globe can still be seen
- Read at 17:25 UTC: `globe`, `bag` and `outing` on a machine of GitHub (`web-globe-myaddlg5`), 90 of 91 green, everything about sounds among them. The red one is about the cards of the campfire and stands in T-038. The scratch tests are deleted, the verify command and `npm run check` are green
- **Finished.** What is left can only be heard on a real phone: line H18 in `apps/mobile/README.md`
