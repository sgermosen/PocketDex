---
id: T-029
title: Repair six small faults that no screen owns
phase: 1
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 00:52
by: 2026-12-29-a
needs: [T-021]
files: [apps/mobile/src/features/globe/Panel.tsx, apps/mobile/src/Root.tsx, apps/mobile/src/stage/Root.tsx, apps/mobile/src/stage/use-quality.ts, apps/mobile/src/stage/scenes/Scenery.tsx, apps/mobile/src/stage/globe/Landmarks.tsx, apps/mobile/src/ui/surfaces/Dialog.tsx, tools/measure.mjs, tools/tasks.mjs, tools/test/handover.test.ts, e2e/globe-near.spec.ts (new)]
verify: npx vitest run --project mobile stage ui && npx vitest run --project tools && npm run typecheck
parts: []
---

## Goal
The readers of the backlog found faults between the screens. Each is small, none belongs to a screen, so everybody would walk past.

## Steps
1. **Slow phones are never recognised.** `useMeter()` in `stage/use-quality.ts` measures the pictures per second and chooses a quality, but nobody calls it. Call it where the scene is known (`stage/Root.tsx`), while a scene with a lot in it (`globe`, `garden`)
   is ready and in front. It must not measure while a scene is being built, or every phone looks slow. Browser tests set the quality by hand (`fixed: true`) and stay as they are.
2. **Scenery and wells stand still.** The models from `props/` have a clip `idle` (wind mills, lanterns, water), but `Scenery.tsx` and the well in `Landmarks.tsx` never name one. Look in one built `.glb` which clips are there, play them, and only for what is near
   on the globe, with `useCalm()` off, and not on quality `low`.
3. **A dialog says nothing.** With *Read to me* on, `Speaker` and `StoryPlayer` speak, but `Dialog` does not (release checklist 9.6). Say title and text when it opens, `hush()` when it closes. Not for `grownUp` questions.
4. **`startStores()` in `Root.tsx` has no catch.** If the storage of the phone fails, the app shows the splash for ever and nobody knows why. Show the page "I tripped" with *Try again*.
5. **`tools/measure.mjs`** does not count the wells of the globes (`well-<realm>`), so a missing one is not in `npm run status`.
6. **`npm run tasks -- check`** warns, without failing, when two tasks that are `taken` by different pages name the same file.

## Done when
- [x] Each of the six has a test or, for 2, a picture before and after
- [x] `npm run check` is green (30 December, 02:53 to 03:11 UTC, each part to its end: types, lint, 4,383 of 4,384 tests, recipes, content, backlog. The one red test, `apps/server/test/db.test.ts`, had run out of its 20 seconds while twenty others used the machine; alone it is green in 7)

## Seen on GitHub
Run 52655673831 (commit `be4279d`, 30 December 01:34 UTC), where nobody else needs the machine: "Somebody is there" is cut in English on the smallest phone, and with large letters on the usual one (`e2e/globe.spec.ts`, four pictures). Since then `Panel.tsx` has been repaired by both accounts; the version with `tight` is on the branch.

## Seen from outside
Both repaired on 30 December, 04:22 UTC:
- `fx/useReactions.ts:55` calls `flyRewards` without `from`, so rewards always start near the middle of the screen, although `flights.ts` promises "from where they were earned" (reviewer of the board, 03:44 UTC)
- `ui/voice.ts:55` (`toSay`) and `ui/game/goal.ts:171` (`inSentences`) are twins that differ only in closing quotation marks and colons

## Where it stands
- **1, speed:** done. `stage/Root.tsx` calls `useMeter` while the globe or the garden is open and in front. `quality.test.ts` (6). Watched in the browser with the level set free: 124 frames of a globe that is still being built, none of them counted; when
  the last file was there, every frame counted.
- **2, things move:** done. `things.test.ts` (4). Seen in the browser with the wind chime of Puddle Harbor on its podium, two pictures 1.7 s apart: on quality `low` nothing of it changes, on `normal` the chimes and the star do. The other account has
  joined it with its models for the gate, the lantern of home and sleeping wells.
- **3, dialogs speak:** done. `voice.test.ts` (1 new), `e2e/dialog.spec.ts` (1).
- **4, the start:** done. `App.tsx` caught it already and shows "I tripped"; the second call in `Root.tsx`, the one without a catch, is gone. `e2e/shell.spec.ts`, "when the phone cannot be read".
- **5, wells:** done. Each globe plans `props/well-<globe>`; the parts of T-093 and T-094 name theirs. `handover.test.ts`.
- **6, shared files:** done. `npm run tasks -- check` prints "Careful: ..." and still ends well. `handover.test.ts`.
- **Seen on GitHub:** repaired in `features/globe/Panel.tsx`, `e2e/globe-near.spec.ts` (new). "Somebody is there" had 167 points and needs 165, so one machine with slightly wider letters was enough. The picture is a little smaller on narrow phones now, a sentence
  may take a second line there, and with a well beside somebody (91 points were left for the words) the picture makes room.
- **Seen from outside:** done. Rewards come out of the button that was touched (`fingerAt` in `ui/shell/flights.ts`, `flights.test.ts`), and there is one rule for what is read aloud (`ui/text/sentences.ts`, `voice.test.ts`).
- **Looked over by a second pair of eyes on 30 December:** the wind chime swings on `normal` and hangs still on `low` and with calm motion, only the dust goes on drifting (three pictures of each, 1.3 s apart, compared point by point). Every question can be
  answered without reading. The emulator of Android measures itself as slow (T-224), so the meter works in the real app, too.
- **Next step:** none here. On real phones: lines V2 and H9 of the sheet in `apps/mobile/README.md` (lamps, wells and the voice).

**Decisions**
- *The meter counts no frame while a model or a piece of the map is on its way, and warms up again afterwards* (`push(dt, undisturbed)`): on the globe something still arrives long after the curtain has opened, and a phone would be called slow for the rest of the day because of it.
- *In a browser the harness fixes the level*: it has no graphics card and would fall to `low` in the middle of a test. A test build on a real phone measures (T-105 needs that).
- *Which clip a thing has comes from the list of the factory* (`FoundModel.clips`): eight things have none, and the engine would look for a missing clip ten times.
- *A thing that is too far away pauses in its pose* (`Model still`) and goes on from there: only `run` changes in the object for the engine, so nothing jumps back.
- *Every thing pauses once, up to 1.8 s, right after the beginning of its clip*: four lamps in a row would nod in time. How long follows from `useId()`, not from its place (the three dream pots all say 0, 0, 0) and not from chance (nothing else on the stage is left to chance, so that two pictures can be compared). Not the `delay` of the engine: on a phone that one comes back before every round, and a lamp would stop in the middle of its swing. Not a later start either: the washing on `sock-mast` begins 9 degrees away from its pose without a clip and would jump there.
- *Near is 55 m*: behind that a lamp that sways is a few pixels wide.
- *A dialog says title and text, not its answers*: "OK" after every sentence would be silly, and the answers have a colour and a picture. A touch on the words says them again, as with everybody who speaks in this game. `toSay` puts a full stop after a headline, otherwise the voice runs on without a breath.
- *`stop()` of `say` instead of `hush()`*: a dialog that closes must not take the voice of the page that opens in the same moment.
- *A start that fails is tested in a browser whose database makes one mistake*: the only place where the real `App.tsx` runs. A second complaint about the same mistake fails the test, so nobody can start the stores twice without a catch again.
- *With two things in reach on a narrow phone, or with large letters, the picture goes and not the words*: whoever is meant stands in the middle of the screen anyway, and the big button shows the hand or the well. A name is one word and gets smaller, a sentence gets a second line.
- *Whoever still walks sees no second button*: there is one thing to do, stand still. The well is offered a moment later.
- *A missing well counts as missing scenery* although the plain well stands in for it: "in the album of the globe there is a soup pot, and here stands a bucket".
- *"Not now" (`no: true`) has the cross of every sheet*, except in questions for grown-ups: the first answer always had a picture, the second one was only a word. Whoever writes an own word for "no" gives it an own picture: a cross beside "I'll stay" would say the opposite. The two that had none ("I'll stay" of the encounter, "Go on cheering" of the Cheer-Off) have one now; `e2e/dialog.spec.ts`.
- *Rewards start where a finger was in the last 1.5 seconds, otherwise a little above the middle*: `App.tsx` hears every touch anyway, so no screen has to measure its button. What had to wait for the HUD (an encounter, a Cheer-Off) starts in the middle: the
  finger that has just closed that page has nothing to do with it. Never nearer than 90 points to an edge, or half of a handful would pop out of the glass.
- *`toSay(a, b)` and `inSentences([a, b])` stay side by side as two ways to write the same rule*: a dozen screens use each of them, among them some that are being built right now.
