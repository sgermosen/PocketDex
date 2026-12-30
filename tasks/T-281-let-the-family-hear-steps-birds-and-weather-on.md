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
files: [apps/mobile/src/stage/globe/Walkers.tsx, apps/mobile/src/stage/globe/Trail.tsx, apps/mobile/src/features/globe/GlobeScreen.tsx, apps/mobile/src/features/globe/use-walk-sound.ts (new), apps/mobile/src/services/shared/walk-sound.ts (new), apps/mobile/test/walk-sound.test.ts (new), apps/mobile/src/services/shared/mixer.ts, packages/sound-factory/README.md]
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
- [ ] `grep -rn "footstep-\|weather-" apps/mobile/src` finds all ten, and a test fails when one is no longer played
- [ ] On the globe there is one loop at most, and none after the screen was left (test)
- [ ] Sounds off in the settings means silence, also for steps
- [ ] `npm run e2e -- globe` is green

## Where it stands
**14:50 UTC, 30 December: read and measured, nothing built yet.** The first builder was stopped at 10:34 by a mistake in our own set-up, not by the task. Its plan, in this order:
1. `services/shared/walk-sound.ts` (pure) with `test/walk-sound.test.ts`: the table ground -> step, `loopFor(...)`, a counter of feet and a small fader that holds one loop at most
2. `mixer.ts`: two gaps that this task needs closed. `unlock()` starts only the music, so **a loop that was opened before the first touch never starts**. And a loop plays on at volume 0 when the sounds are switched off, which costs battery. Look first: T-275 (other account) may have changed the mixer since
3. The hook `features/globe/use-walk-sound.ts` and its one line in `GlobeScreen.tsx`
4. The feet in `stage/globe/Walkers.tsx`
5. In the browser: the app opened again in the middle of an outing, one loop, none after leaving, silence at 0

Decided so far:
- **The sound of a step comes from `theme.floor.pattern`** (T-280), as a `Record<GroundPattern, ...>`: a new pattern does not compile before somebody has said how it sounds. No list of globes
- **No step for a keeper on wheels.** The figure rolls (`ROLLING` in `stage/keeper/moves.ts`), feet would be wrong
