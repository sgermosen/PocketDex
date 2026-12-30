---
id: T-283
title: Make the great moments great: legends, guardians, shimmering colours and Glow-Ups
phase: 2
tier: sonnet
size: M
area: app
status: open
needs: [T-033, T-282]
files: [apps/mobile/src/features/encounter/*, apps/mobile/src/meet/*, apps/mobile/src/stage/effects/recipes.ts, apps/mobile/src/stage/scenes/GlowupScene.tsx, apps/mobile/src/stage/scenes/Scenery.tsx, apps/mobile/test/ui/flashes.test.ts, packages/i18n/src/en/encounter.ts, packages/i18n/src/es/encounter.ts, e2e/encounter.spec.ts, e2e/stage.spec.ts]
verify: npx vitest run --project mobile encounter flashes && npm run e2e -- encounter
parts: []
---

## Goal
A legend that a family has worked for over weeks clears up with exactly the same light, sound and music as the first sleepy pillow. A creature in shimmering colours, which most people see once in sixty meetings, is not even mentioned. And a Glow-Up happens on an empty brown hill.
After this task these moments can be told apart with closed eyes and from the other side of the room.

## What is there already
- The light of a meeting: `TRUE_COLOURS` in `stage/effects/recipes.ts` (about 90 small lights), the same for everybody. `rarity` only changes the mini-game (`features/encounter/Meeting.tsx`, about line 203). The timing is in `meet/pace.ts` (`COLOURS`)
- 20 creatures are legendary (`rarity: 'legendary'`), eight are guardians (`role: 'guardian'`)
- The music `guardian` is played only in Cheer-Offs (`features/match/CheerOff.tsx`, `features/coop/Play.tsx`)
- `encounter.prismatic` changes only the skin of the model. No sound, no sentence, no tag on `FriendCard.tsx`, which has a row of tags already. The words *prismatic* / *arcoíris* are in `common.word`
- `stage/scenes/GlowupScene.tsx` has weather, island, ring and air, but no `Scenery`. During the change the creature is a flat pale shape on empty ground (make the pictures with `npm run e2e -- stage -g "glowup"`, then they are in `.shots/stage`)

## Steps
1. **Three sizes of the moment**, chosen by one pure function: everybody, guardian, legend. The larger ones have a prelude in the Mist (its light glows through before the ribbon), a second wave of light in the two colours of the creature, a longer time before the name, and the music `guardian` from the first beat. A guardian and a legend must differ, too.
2. **Shimmering colours** are something from the first second: a rainbow glint in the Mist, one own chime (the factory can make it, or `lantern-lit` in a row), a sentence of Wick when it stands there, and a tag on the card with the sticker of the album. A surprise, never a prize: no number, no chance, no "rare".
3. **Glow-Up:** the scenery of the globe the creature comes from (`Scenery`), lower light around it, and the shape glows from inside in its own colours instead of one pale tone. Up to three friends from the garden watch, if the quality of the phone allows it (`stage/use-quality.ts`).
4. Calm motion: the same differences with colour, music and words, without anything that flies. Without the 3D picture: `Halo.tsx` gets the three sizes.
5. Pictures of the light itself: six held moments (0, 0.3, 0.6, 1.0, 1.5, 2.5 s after the burst) for a small one, a guardian, a legend and a shimmering one. Until now every picture was taken after the burst was over.

## Easy to get wrong
- **Not more than three flashes in a second** (`apps/mobile/test/ui/flashes.test.ts`). Brighter means longer and larger, never faster
- Whoever cannot wait goes on with one touch, also here. The creature comes into the album at the same moment as today: a phone that is closed in the middle loses nothing
- [The charter](../docs/ENGAGEMENT.md): no paid luck and nothing that feels like a draw. A creature without shimmering colours must not look like the smaller prize
- The number of lights on a cheap phone (`use-quality.ts`): the second wave comes after the first one, not on top of it
- In the real room the friend has its true size. Look at the same moments in `e2e/room.spec.ts`

## Done when
- [ ] Somebody who sees only the pictures of step 5 can name which of the four it is
- [ ] Shimmering colours are said, heard and written on the card, in both languages
- [ ] The Glow-Up shows a place, and the shape has the colours of the creature: `npm run e2e -- stage -g "glowup"` and `npm run look -- phone -g "glowup"`
- [ ] The test for flashes, calm motion and the flat way are green
