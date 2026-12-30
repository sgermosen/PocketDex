---
id: T-282
title: Let every meeting show who is there: a voice, a mischief and a trick of its own
phase: 2
tier: haiku
size: M
area: app
status: open
needs: [T-033]
files: [apps/mobile/src/services/shared/voice-of.ts (new), apps/mobile/test/voice-of.test.ts (new), apps/mobile/src/features/encounter/*, apps/mobile/src/features/welcome/FirstMeeting.tsx, apps/mobile/src/features/welcome/JoinsUs.tsx, apps/mobile/src/stage/globe/AtHome.tsx, apps/mobile/src/stage/scenes/GardenScene.tsx, apps/mobile/src/stage/effects/recipes.ts, apps/mobile/test/features/encounter.test.ts, e2e/encounter.spec.ts, e2e/room.spec.ts, packages/i18n/src/en/encounter.ts, packages/i18n/src/es/encounter.ts]
verify: npx vitest run --project mobile voice-of encounter
parts: []
---

## Goal
Every Brumigo has a mischief and a trick with a name of its own, and its voice can be made higher and lower. A meeting shows none of it: Wick always says "Somebody is in there.", all of one feeling have exactly the same voice, and the name of the trick is never said.
After this task three small things make every meeting the meeting with this one.

## What is there already
- **Voice:** `services.audio.play(id, { rate })`. `packages/sound-factory/README.md` says the voices are made for 0.75 (big) to 1.4 (tiny). Nobody passes a `rate`: `features/encounter/Meeting.tsx` (about line 93), `use-friend-touch.ts`, `Colours.tsx` (about 55), `features/welcome/FirstMeeting.tsx`, `welcome/JoinsUs.tsx`, `stage/globe/AtHome.tsx`, `stage/scenes/GardenScene.tsx`
- **Mischief:** `species.mischief`, at most 100 characters, in both languages. Shown only on its page in the album. The sentence of the meeting is `encounter.meet.somebody`, said in `features/encounter/wick.ts` (case `meet`); how long it stays is in `pace.ts`
- **Trick:** `species.trick = { id, name }`. 24 movements, 368 names. In a meeting it is shown at `COLOURS.trick` (`meet/pace.ts`) by `Colours.tsx`, without a word. No trick has a sound; its lights are in `TRICK_EFFECTS` (`stage/effects/recipes.ts`)

## Steps
1. `voice-of.ts`: a pure `voiceOf(species, size)` that returns a rate. The family decides (`hash32(species.line)` from `@game/core`, spread evenly from 0.85 to 1.25), the first form is a little higher (x 1.08), the third a little lower (x 0.92), a tiny one x 1.08, a big one x 0.92. Never below 0.75 or above 1.4.
   Test: the same creature always has the same voice, all 368 stay inside, a third form is lower than its first one.
2. Pass it at all seven places above. The example sound in the settings stays as it is.
3. **The mischief is the second sentence of the meeting.** `encounter.meet.somebody` stays the first one, because the tests and people who listen know it. After it Wick tells what this one is up to: the text comes from `species.mischief`, without the name (nobody knows yet who it is). Whoever has read-aloud on hears it. The beat lasts as long as reading takes (`pauseOf`), and a touch goes on at once, as today.
4. **The name of the trick** appears while it is shown, as a small ribbon below the name of the creature, and is read aloud. A new key `encounter.colours.trick` in both languages, for example "{trick}!".
5. **A sound for every trick**: a table from the 24 tricks to sounds that exist (`packages/sound-factory/src/ids.ts`): bubbles `bubble-pop`, sneeze `bubble-sneeze`, hearts `heart-up`, notes `wind-chime`, stars `charm-shine`, splash `charm-splash`, petals `charm-bloom`, puff `charm-breeze`, sparks `charm-zap`, peekaboo `peek-out`, dance and spin `copy-move-1` to `-4`, and so on.
   Type it as `Record<TrickId, SoundId>`, then the compiler names every trick that is missing. Played wherever a trick is asked for: meeting, garden, the page of the friend.

## Easy to get wrong
- Do not begin before T-033 is `done`: the same files
- A mischief sometimes gives a name away (`grep` for the name of the creature in its own mischief): then only the first sentence is said
- Loops such as `weather-snow` are no sound for a trick
- Two sounds at the same moment: the voice comes first, the trick 200 ms later
- `e2e/encounter.spec.ts` and `e2e/room.spec.ts` look for "Somebody is in there.". It has to be visible first. Never take that line out of a test
- Long sentences on a small phone and with the largest letters: look at the pictures `small` and `large`

## Done when
- [ ] The test of step 1 is green, and `grep -rnE "voice-(happy|[$])" apps/mobile/src` shows no place without a rate except the settings and the list of files
- [ ] Wick tells the mischief of this creature in both languages, and it is read aloud
- [ ] The name of the trick stands in the picture of the true colours
- [ ] All 24 tricks have a sound, and the type makes sure of it
- [ ] `npm run e2e -- encounter` is green and its pictures were looked at
