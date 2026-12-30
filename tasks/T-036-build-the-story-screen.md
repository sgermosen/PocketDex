---
id: T-036
title: Build the story screen, and the story at the campfire
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 04:47
by: 2026-12-29-a
needs: [T-021, T-032]
files: [apps/mobile/src/features/story/* (new), apps/mobile/src/features/index.ts, apps/mobile/src/state/stories.ts (new), apps/mobile/src/features/outing/Campfire.tsx, apps/mobile/src/features/outing/Cards.tsx, packages/i18n/src/en/story.ts, packages/i18n/src/es/story.ts, packages/i18n/src/en/outing.ts, packages/i18n/src/es/outing.ts, apps/mobile/test/features/story.test.ts (new), e2e/story.spec.ts (new), apps/mobile/src/features/outing/PaintedFire.tsx (new), apps/mobile/src/ui/game/StoryPlayer.tsx, apps/mobile/src/ui/game/ReadOn.tsx (new), apps/mobile/src/ui/game/Speaker.tsx, apps/mobile/src/ui/game/CharacterPortrait.tsx, apps/mobile/src/ui/voice.ts, apps/mobile/test/ui/voice.test.ts (new), apps/mobile/src/stage/clay/hills.ts, apps/mobile/test/stage/hills.test.ts (new), e2e/support/campfire.ts (new)]
verify: npx vitest run --project mobile features/story && npm run e2e -- story
parts: [screens/story, texts/story]
---

## Goal
Nana Mira's globes tell a story in 154 small scenes: how each globe begins and ends, and what happens at most of the stages. All of them are written, in both languages. This screen lets people hear them: from the journey (T-050) and, the
best place for it, at the campfire, when the walk is over and somebody has earned the next piece.

## Read first
- `docs/guides/ADD_A_SCREEN.md`; `docs/STORY_BIBLE.md` sections 1 and 2; `docs/ENGAGEMENT.md` rules E5 and E11
- `apps/mobile/src/ui/game/StoryPlayer.tsx`: does nearly everything already
- `packages/core/src/content-types.ts`: `StoryBeat`, `StageDef.intro`, `StageDef.outro`, `RealmDef.intro`, `RealmDef.outro`. `RealmProgress` in `packages/core/src/state.ts`
- `apps/mobile/src/features/outing/Campfire.tsx` and `Cards.tsx`: where the fifth card goes. T-050 in this folder, step 6: the markers

## What is there already
- `Screens['story']` = `{ beats: 'intro' | 'outro'; realm?: RealmId; stage?: StageId }`. A stage may have an intro, an outro, both or none; a globe always has both. One to five bubbles, and more than half of the scenes are a single one
- `StoryPlayer({ beats, speciesOf, onDone, onSkip, onBeat })`: portrait, bubble, letters that appear while Wick crackles, reading aloud, dots, arrow, a way to skip. A touch anywhere goes on. In calm mode the text is there at once. testIDs `story`, `story-next`, `story-read`, `story-skip`
- `content.realms`, `content.realmById`, `content.speciesById`: everything in the language of the player
- `player.realms[id]`: `stage` = number of stages that are cleared one after the other = index of the first open one, `cleared`, `introSeen`. Missing for a globe that was never reached
- `run({ type: 'realm.introSeen', realm })` and `run({ type: 'flag', key, value })`. A flag is a number and can also be set to a smaller one, so look before you write
- **Markers, shared with T-050:** intro of a globe = `introSeen`; end of a globe = flag `seen:outro:<realm>` = 1; stages = flags `seen:intro:<realm>` and `seen:outro:<realm>:stages`, value = number (from 1) of the last stage whose story was opened
- While `story` is in front, sounds and notes of other things wait (`UNDISTURBED` in `src/fx/reactions.ts`)
- `Speaker({ who, face, text, species, side, size })`: one line with portrait and bubble. **It speaks as soon as it is mounted.** `Swiper({ children, onCard })`: one child per card, `false` and `null` are left out, all of them are mounted from the
  start; `onCard(index)` says which one is in the middle, also for the first one

## Steps
1. **`state/stories.ts`**, pure, because three features need it and features never import each other:
   ```ts
   type StoryRef = Screens['story'];   // import type from '../contracts/nav.ts'
   /** The bubbles. A stage wins over a globe. null = there is no such story. */
   export function storyOf(ref: StoryRef, content: GameContent): readonly StoryBeat[] | null;
   /** The command that remembers that this story was opened. null = that, or a later one, is remembered already. */
   export function markerOf(ref: StoryRef, player: PlayerState, content: GameContent): Command | null;
   /** A piece that was earned and never opened: the end of the active globe first, otherwise its newest stage with an outro. null = none. */
   export function untoldStory(player: PlayerState, content: GameContent): StoryRef | null;
   ```
   The globe of a stage: `content.realms.find((realm) => realm.stages.some((one) => one.id === stage))`. Only the newest one is offered: three stages in one evening make one story, the others can be heard on the path.
2. **`story: { component: StoryScreen, presentation: 'full' }`.** On top a `RibbonTitle` with the title of the stage or the name of the globe, and a `Tag` with `story.before` (*"How it begins"*) or `story.after` (*"What happened then"*). Below it `StoryPlayer` with
   `speciesOf={(id) => content.speciesById.get(id)}`. `onDone` and `onSkip` both `nav.back()`: skipping is allowed from the first bubble on, every time.
3. **Behind it:** the active globe → `useStage({ kind: 'globe', view: 'overview' }, { covers: { bottom: height * 0.5 } })`, another globe → `{ kind: 'title', lit: true }`, the attic where the globes stand. The scene never changes between two bubbles: a curtain in
   the middle of a sentence would be the loudest thing in the story. No wish for music: what played before (campfire, theme of the globe) plays on. `useAwake()` when T-025 is done.
4. **Remember** when it opens, in an effect: `const marker = markerOf(params, player, content); if (marker) run(marker)`. T-050 does the same before it opens the screen; the second time changes nothing.
5. **Nothing there** (a stage without this story, an unknown id from older content): `nav.back()` in an effect, no message. Nobody can have asked for it on purpose.
6. **The card at the campfire**, between the question and the thank-you, only when `untoldStory` has one: icon `story`, title *"A story for tonight"*, and the first bubble as `Speaker`, mounted when its card is in the middle for the first time. One bubble: that is the whole
   story, no button; `run(marker)` as soon as the card is in the middle. More: a secondary button *"And then?"* → `nav.push('story', ref)`; it sets the marker by itself. Read `untoldStory` once when the campfire opens and keep it, or the card disappears while its
   story is told. Words in `outing.campfire.story.*`. **Home stays the largest button and stays where it is.**
7. Texts: `story.ts` holds only the words of this screen. Its first line promises "tips and what Wick says"; tips live in the file of their own screen, stories in `packages/content`. Correct that line in both languages.

## Easy to get wrong
- Going to `story` and back must not end the walk a second time or lose the cards: the campfire sleeps and wakes up again (`useRecap` has a ref for that), and the swiper should come back to the card of the story. Test it
- `player.realms[realm]?.stage` counts cleared stages of a globe that is not finished, and equals `stages.length` when it is
- Never lower a marker: whoever hears stage 3 again after stage 9 has still heard stage 9
- No story opens by itself, nowhere. No "new!" on the card, no number of stories that are left, no picture of what could be earned
- A child that cannot read: with `readAloud` the player speaks by itself; without it the button with the loudspeaker is there in every bubble. Do not add a second voice
- The welcome plays the first intro by itself (T-030) and sets `introSeen`. This screen is not used there

## Done when
- [x] Unit tests: `storyOf` finds every story of `content` (a loop over all globes and stages) and gives null for `ch-05`; `markerOf` for all four kinds, and null for an older stage; `untoldStory` for a new player, after `ch-03`, after `ch-04` with the outro of `ch-03` not heard (→ `ch-04`),
      after `ch-05` (→ `ch-04`), after a finished globe, with everything heard
- [x] e2e: the intro of the first globe to the last bubble and back to the screen before; skipped in the first bubble; `{ beats: 'outro', stage: 'ch-05' }` comes back at once; a campfire after `ch-03` (one bubble) and one after the
      first globe is finished (four bubbles), with `realms` written into a copy of the player by `g.stores.game.setState(...)`: card, story, and the four other cards and *Home* are still right afterwards; the next campfire has no such card
- [x] Pictures of a story with Wick, with Count Hurry (other side), with a Brumigo, and of the campfire card with `also: ['small', 'tablet']`, one of them with `stage: true`, looked at in both languages
- [x] `npm run check` is green

## Seen on GitHub
Run 52655673831 (commit `be4279d`, 30 December 01:34 UTC), where nobody else needs the machine: everything of the story is green but `e2e/story.spec.ts:177` ("read to me"), line 205: after the story the last line is still being spoken ("I remember. This patch is the first day of school..."), or somebody says it again.
- The same code was green there in the two runs after it (52661397443, 02:16 UTC, and 52667083190, 02:58 UTC), as are all other tests of the story, both with the 3D picture included. So it was a race: *Skip* left the voice to the screen, which stops it when it has faded away, and that took longer than the 0.9 seconds of the test.
- **Repaired (03:50 UTC):** *Skip* stops the voice in the same moment, like the arrow after the last bubble. *Home* at the fire does so too; before, a story went on talking while Wick was asleep already. The test asks right after the touch and does not wait for luck any more. Not seen on GitHub yet.

**Seen from outside** (2026-12-30-a, 06:20 UTC), run 52688011950, code of 05:36: two tests were red on a slow machine. Repaired at 07:20 UTC, and not seen there yet:
- `story.spec.ts` (*who is still in the Mist*): after *Skip* the old story was still fading away when the next one was pushed, so there were two elements `story` for a moment. The test waits now until the first one is gone.
- `story.spec.ts` (*very large letters*): the loop touched again after 500 ms, the words were still on their way, and the page was turned although nobody had seen the end of the sentence. That was the app, too: see *A touch while the words are still moving* below. The test waits until
  the words stand still, and a second test is a phone so slow that the finger is always back before anything has moved.

## Where it stands
**Works:** all of it. `state/stories.ts`; the screen `features/story`; the fifth card at the campfire (`StoryCard` in `outing/Cards.tsx`), chosen once in `useRecap`; every line is spoken once and only when it is its turn. Tests: `test/features/story.test.ts`,
`test/ui/voice.test.ts`, `test/stage/hills.test.ts`, `e2e/story.spec.ts` (14 tests; two of them show the 3D picture and take more than a minute each). The helpers for tests at the fire are in `e2e/support/campfire.ts`.
`docs/guides/ADD_A_SCREEN.md` section 4 says how to open a story: the screen sets the marker by itself, so the journey (T-050) does not have to.

**Missing:** nobody has heard a story with the screen reader of a real phone, or moved the cards at the fire with a real thumb yet: rows P1 and H8 of the sheet in `apps/mobile/README.md`.

**`npm run check`** on 30 December, step by step, because several others were working on the same machine: recipes and content (06:57), types (07:31), lint (06:37) and the backlog are green. Of the 5,818 unit tests four were red at 06:51, all of them in
`apps/server/test/accounts/family.test.ts`, which somebody was just writing (T-068); at 07:35 that file was green, too.

**Played by a second pair of eyes** (30 December, from 04:47), who found and repaired this:
- *A touch right after another one does nothing in a story* (`FirstMoments` in `StoryPlayer`, 0.4 s after a new bubble, after the rest of its text and after the next part of a long one). Whoever touches everything twice, or has a trembling hand, saw the end of a
  sentence for a tenth of a second, and a story with one bubble was closed before anybody had read it. There is no way back to a bubble.
- *A touch while the words are still moving brings them to their place, and never turns the page* (`ReadOn`, for very large letters). The app took them as arrived the moment it had sent them. On a slow machine the next touch closed the bubble before its end was seen.
- *The buttons of the bubble have the size of the house* (56 instead of 52 and 48): a finger that misses the loudspeaker turned the page.
- *Nobody talks on in a pocket* (`ui/voice.ts`): Android said the line to its end after the phone was put away. `say({ onStopped })` closes the mouth of whoever was stopped.
- *A touch on the face of the speaker turns the page* (`StoryPlayer`), and at the fire it says the line (`Speaker`). It did nothing, and small children touch the face first.
- *The way to skip never comes up where a face has just been.* It stood beside the bubble, opposite of the speaker. When somebody on the other side began to speak, as in 54 of the 72 stories with more than one bubble, it took the place of the last
  face, and the next touch of a small child would have closed the story. Now it is high up at the right. Where the words need all of the room (a long text at 320 x 568, very large letters) it stands below the title, in
  the middle between the two places for faces, so that no line is lost.
- *Who is still in the Mist looks like it* (`misted` in `StoryPlayer`). In every globe the guardian speaks once before its last stage. "Now her own name is gone, too", says Count Hurry, and then a bright, smiling face came with her name on the tag. Now it is
  silver-blue, has its feeling, and the tag says "Somebody in the Mist". Who it is stays no secret, the goal of the stage names it. But whoever sits in the Mist has lost it.
- *A story of one bubble has no dots any more* (82 of the 154): a single one says nothing.
- *Without the 3D picture a drawn fire burns behind the cards* (`outing/PaintedFire.tsx`). There was only an empty sky.
- *A screen reader says the next bubble also on an iPhone and in calm mode* (`StoryPlayer`), where the live region is silent. Read in the sources of React Native, not heard on a phone.

**Decisions**
- *Behind the story stands the guardian of its globe, not the globe seen from afar* (step 3 said the globe or the attic). Seen from afar the globe is an almost empty plate, and the attic has nothing to do with the story. The guardian is who all of these stories are
  about, and the end of seven of the eight globes begins with its words. It stands in the Mist until the last stage of its globe is over, then in its true colours, and it moves when its bubble comes. It is one `encounter` scene for the whole story, so there is still
  no curtain between two bubbles.
- *Without the 3D engine its portrait hangs in the free middle.* It is left out when less than 64 points are free: a dot between the ribbon and the bubble helps nobody.
- *The camera looks at what the ribbon and the highest bubble leave free*, both are measured. A longer bubble moves it once, a shorter one does not move it back.
- *No hill stands in front of a small stage any more* (`clay/hills.ts`, `open`): on a small phone the camera is farther away than the ring of hills, and one of them hid the guardian. The same would have happened in the encounter.
- *Very large letters scroll inside the bubble*, and the speaker's portrait is smaller on phones lower than 620 points. The arrow stays where it is, and a touch shows the rest of the text before it turns the page (`ui/game/ReadOn.tsx`): whoever needs large
  letters must not lose the end of a sentence.
- *When the end of the active globe was heard, `untoldStory` gives nothing*, even if the outro of its last stage was never opened: that piece happened just before the end, it would be a step back.
- *`markerOf` gives null for a story that does not exist and for a globe that was never reached*: the rules would refuse the command.
- *The story of the evening is chosen in `useRecap`, after the walk has ended*: the last steps can still clear a stage. It is chosen once, so the card stays while its story is told.
- *The card is there from the start but silent until it is in the middle* (`Speaker silent`), instead of being mounted late (step 6): otherwise the cards and the camera would jump.
- *On the card the title stands beside the speaker and the bubble has the whole width* (`Speaker title`): beside the portrait the longest lines were eight rows high on a small phone, and Home would have been pushed away.
- *When there is not enough room, the cards at the fire give way, and never Home or the arrows.* On the smallest phone with large letters the longest story (`bw-07` in Spanish) pushed half of Home off the screen, with the largest letters all of it: nobody
  would have found the way home. Now the footer of `OnStage` can shrink, and a card of the `Swiper` scrolls inside with soft edges. `homeIsTheBiggest` in `e2e/support/campfire.ts` also asks that Home is on the screen as a whole.
- *All cards at the fire stand on the same line*, right above the arrows. In the browser the lower ones hung at the top of their row, with a hole below them.
- *Who leaves, hears no more.* *Skip*, the last arrow and *Home* silence the voice at once instead of waiting until the screen has faded away.
- *A voice stops only itself.* `say()` gives back a function that stops its own line. Before, a screen that fell asleep silenced the one that had just come.
- *No wish for music*: what played before plays on.
