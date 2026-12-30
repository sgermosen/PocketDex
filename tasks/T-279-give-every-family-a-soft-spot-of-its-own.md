---
id: T-279
title: Give every Brumigo a soft spot of its own, and meet later forms in another way
phase: 1
tier: sonnet
size: L
area: content
status: done
needs: []
files: [packages/core/src/chart.ts, packages/core/src/content-types.ts, packages/core/src/rules/encounters.ts, packages/core/test/chart.test.ts, packages/core/test/encounters.test.ts, packages/content/src/define.ts, packages/content/src/translate.ts, packages/content/src/validate.ts, packages/content/src/realms/cozy-hollow.ts, packages/content/src/es/cozy-hollow.ts, apps/mobile/src/features/encounter/beats.ts, apps/mobile/src/features/encounter/wick.ts, apps/mobile/src/features/album/SpeciesScreen.tsx, apps/admin/src/pages/content/creature.tsx, docs/GAME_DESIGN.md, docs/guides/ADD_A_CREATURE.md]
verify: npx vitest run --project core chart encounters && npm run content:check && npm run simulate
parts: []
---

## Goal
What a Brumigo needs depends only on its element today, so all eleven cozy friends of the first globe want the same two charms for the same two reasons. And whoever has won the first form of a family there knows everything about the other two.
After this task every Brumigo of Cozy Hollow, the globe that everybody sees first, has one soft spot that is its own, with a reason that only fits this one, and a later form is met in another way than the first one. The order for this game says it in so many words: at least 350 creatures, *each with its own weaknesses*.
**One for each creature, not one for each family** (decided by the lead, 30 December 10:25 UTC): whoever has grown has other wishes, and that is a reason to be curious about somebody whom one has met as a child.

## What is there already
- `packages/core/src/chart.ts`: `SOFT_SPOTS` (two per element, each with a reason), `GRUMBLES`, `charmEffect`, `charmMultiplier`, `softSpotsOf`
- What makes a meeting different today: feeling (`mood`, it also chooses the mini-game), ribbon (`seal`), element, and the favourite treat (45 instead of 15 Mist). Together 307 combinations for 368 creatures (counted on 30 December). That part is fine and stays
- `packages/content/src/define.ts`: a form may already have its own `mood`, `seal`, `treat`, `ring`, `daypart`. The other globes use it: only 0 to 7 of their families are the same in every form. **In Cozy Hollow all 13 families that glow up are**
- Who asks the chart about a **meeting**: `rules/encounters.ts` (`offerCharms`, `purifyRound`, also for the buddy), `features/encounter/beats.ts` (`helpFor`), `features/encounter/wick.ts` (cases `soothe` and `answer`, texts `common.because.<element>.first|second`), `features/album/SpeciesScreen.tsx`,
  `apps/admin/src/pages/content/creature.tsx`, `tools/album-page/build.ts`, `apps/mobile/src/debug/controls.ts`, `apps/server/src/cli/demo-player.ts`, `packages/content/test/family/model-outing.ts`, `packages/core/test/support/play.ts`, `e2e/support/family.ts`
- Who asks it about a **Cheer-Off**: `match.ts` and `features/match/`. They stay as they are

## Steps
1. **The rule.** `softSpot?: { needs: ElementId; because: string }` in `Species` (`content-types.ts`), written at each form in the content (`define.ts`: in the shortest way that stays readable, for example `wish: ['breeze', 'A pancake only turns when it flies.']`). It comes **in addition** to the two of the element: what a child has learned from the chart stays true everywhere. In `chart.ts` two small functions,
   for example `softSpotsFor(species)` and `effectOn(charm, species)`; without an own soft spot they say what the chart says. In a Cheer-Off only the element counts.
2. **The charms on the table** (`offerCharms`). One soft spot is always there, now one of three, and the other places are filled with charms that are none, exactly as today. So the chance to find one does not change. Whoever sees more than three charms always finds the own one. Tests: with and without own soft spot, every helper.
3. **`validate.ts`**: `needs` is not the element itself, not its grumble and not one of its two soft spots; the reason keeps the limit of a story line. No two creatures of a globe have the same sentence, and within one family no two forms need the same. `translate.ts`: the sentence is a text of the creature like its `moment`. A missing one is a warning for now, one line for each globe and not one for each creature.
4. **Everybody who shows it.** `helpFor` prefers the own soft spot when it is on the table, Wick says its reason, the page in the album and the console show it as a third one. These sentences come with the content and not from `packages/i18n`.
5. **Forty sentences** for the forty of Cozy Hollow, in English and Spanish, as short and concrete as those in `chart.ts`, and about this one only: read its `moment`, `mischief` and `gift` first. Spread the elements: every charm is somebody's own soft spot, none of them more than five times. Ideas: flaplet breeze (*A pancake only turns when it flies.*), undabed shine (*One night light, and it is only dust down there.*),
   lampkin zap, blockle pebble (*A tower wants firm ground.*), plumpo breeze (feathers want to fly), mallowink cozy (two hands around the cup).
6. **The later forms of Cozy Hollow.** First forms stay as they are, because the welcome is built on them. The feeling has to fit what the creature does (`mischief`), later ones may have harder ribbons. A proposal, better it where you know better:

   | Form | Feeling, ribbon | Form | Feeling, ribbon |
   |---|---|---|---|
   | blanketeer | grumpy, zigzag | cushtellan | silly, heart |
   | sockrates | curious, spiral | pairadise | silly, infinity |
   | cocoamoo | gloomy, heart | cocoamoose | scared, zigzag |
   | duvetta | grumpy, moon | grandoze | sleepy, spiral |
   | creakle | curious, triangle | boogentle | shy, moon |
   | flipjack | silly, spiral | stackaroo | jumpy, zigzag |
   | pillowallop | silly, moon | plumpion | curious, star |
   | sewprise | curious, drop | jigsawyer | curious, triangle |
   | lampadour | shy, star | ouchitect | curious, triangle |
   | bedgehog | grumpy, triangle | midnibble | curious, moon |

7. `docs/GAME_DESIGN.md` (*Twelve elements*) and `docs/guides/ADD_A_CREATURE.md` say it.
8. **Make one task for each of the other seven globes and one for the festivals** (`npm run tasks -- new "Write the own soft spots of Backyard Wilds" --phase 2 --tier haiku --size S --area content`): only one element and one sentence for each creature, in both languages, with your Cozy Hollow as the example to copy. When all are done, the warning of step 3 becomes an error.

## Easy to get wrong
- **The feeling is baked into the model** (its `misted` clip). After step 6 run `npm run assets`, it builds only what has changed. T-233 builds every model again: be earlier than its last step, or tell it
- Tests know some of these forms by name: sockrates, duvetta, grandoze, pillowallop, bedgehog, cocoamoo, jigsawyer, cushtellan, blanketeer (`e2e/`, `apps/mobile/test`, `packages/creature-factory/test`). `grep` for each one. A test that wants "somebody sleepy" gets another creature, never a weaker sentence
- A meeting that was begun before the update has other faces on its table. It must still be possible to finish it
- App and server work out the same meeting: look at `apps/mobile/test/two-versions.test.ts` for what happens when one of them is older
- At least two creatures of every feeling per globe (`content:check` warns)
- No reason may shame anybody or use fear. The voice stands in `docs/STORY_BIBLE.md`, the one for Spanish at the top of `packages/content/src/es/cozy-hollow.ts`

## Done when
- [x] Each of the 40 of Cozy Hollow has a soft spot of its own with a sentence that fits nobody else, in both languages
- [x] In Cozy Hollow no later form has the same feeling and the same ribbon as the form before it
- [x] The own soft spot doubles in a meeting and changes nothing in a Cheer-Off; both are tested
- [x] `npm run simulate` meets all targets without a change in `balance.ts`
- [x] `npm run e2e -- encounter` is green, and the picture of the answer with the own reason was looked at
- [x] The tasks for the other globes and the festivals exist

**Seen from outside** (2026-12-29-a, who built the meeting, T-033, 10:35 UTC), three things that you would otherwise have to find out:
- **Who else asks the chart about a meeting:** `e2e/encounter.spec.ts` (`softFor`, `soothe`), `apps/mobile/test/features/encounter.test.ts`, `e2e/less-motion.spec.ts`, `e2e/room.spec.ts`. The welcome plays its first meeting by itself, without the rules (`features/welcome/FirstMeeting.tsx`, `rehearsal.ts`), with the first soft spot of the element
- **How long a reason may be:** the longest that was looked at on 320 x 568 points have 42 letters in English and 59 in Spanish. Little ones hear the question before it in the same bubble, above charms and treats, and the friend above it only gets what is left. A longer one costs the friend its face
- The pause after an answer is as long as its sentence needs, also when it is read aloud (`pauseOf`). Nothing to do there

## Where it stands
**Everything of the steps is built** (2026-12-30-a, 11:05 UTC). Unit tests of core, content, i18n, app, server and console, types, content check in both languages and simulate are green.

- **The rule:** `softSpotsFor` and `effectOn` in `chart.ts`, the table in `offerCharms`, `facesOf` for a meeting that was begun before an update changed the feeling. The Cheer-Off still asks `charmEffect`
- **The words:** forty in each language, at most 60 letters in both, which `content:check` holds. The longest is that of sockrates in Spanish
- **Where one sees it:** Wick's hint and answer, the card "Only Dozibel has this one" on the page in the album, the console, the album as a web page. Pictures: `own-hint`, `own-reason`, `long-reason` (`encounter`), `friend-middle` (`album`)
- **Later forms:** as in the table above, except plumpion (stays jumpy, star: it hops like a champion), sewprise (jumpy, spiral) and bedgehog (grumpy, star). 14 models were built here and looked at in both clips; T-233 knows that they have to go into the next native build
- **The other 328:** T-286 to T-293, all written at 11:22 UTC; a creature without an own one is an error now
- **Browser, 11:35 UTC:** all 20 of `encounter` and all 13 of `album` are green. `album` was red once before (the two tests with quick fingers) on a crowded machine. In `room` two are red that belong to T-098: `e2e/room.spec.ts:644` (the name on the card is 25 points high on the small phone in Spanish) and `:742` (the first friend of the photo panel is outside the picture)

**Looked at by 2026-12-30-a** (second pair of eyes, who had not built it, 11:45 to 12:30 UTC):
- **Changed:** the sentence of couchameleon, in both languages: "Sit down softly" did not lead anybody to the warm sock. On its page in the album the two spots of the element are one thing each for a screen reader, like the own one. With large letters on a narrow phone all three stand one below the other, because beside the sign a long word had no room
- **New tests:** no later form of any globe has feeling and ribbon of the form before it, and in every globe every charm is needed by one to five (`packages/content/test/validate.test.ts`); a little one who drums on the longest reason, in Spanish on the smallest phone with a treat on the table; the voice reads the own reason, as a hint and as an answer; letters of 1.3 and 2 words, now with the longest reason and
  the face measured (`e2e/encounter.spec.ts`); the page in the album with the largest letters and the longest word (`e2e/album.spec.ts`)
- **Known, and left as it is:** with letters of 2 words, five charms and 320 x 568 points Wick's bubble shows the first line of the longest reason, and the rest comes by pulling. That is how T-033 built the bubble, and the friend keeps its face
- **Green at the end:** all 42 browser tests of `album` and `encounter` on GitHub, simulate with all targets, content check, types and biome of the files, the unit tests of the parts touched
