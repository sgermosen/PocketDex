---
id: T-032
title: Finish the edges of the handshake and the campfire
phase: 1
tier: haiku
size: S
area: app
status: done
needs: [T-021]
files: [apps/mobile/src/features/outing/Campfire.tsx, apps/mobile/src/features/outing/Cards.tsx, apps/mobile/src/features/outing/Handshake.tsx, apps/mobile/src/features/outing/use-recap.ts, apps/mobile/src/features/outing/friends.ts (new), apps/mobile/test/features/outing.test.ts (new), packages/i18n/src/en/outing.ts, packages/i18n/src/es/outing.ts, e2e/outing.spec.ts]
verify: npx vitest run --project mobile features/outing && npm run e2e -- outing
parts: [screens/handshake, screens/campfire, texts/outing]
---

## Goal
Both screens are built and work (commit 58b3f1a): the first example of a finished feature. Five small things are missing. Three of them a family would notice: the last steps of a walk are not counted, a sparkling friend looks plain at the
fire, and a child whose day is over reads *"Time for the campfire"* although no walk has begun.

## Read first
- `apps/mobile/src/features/outing/` (all files, about 600 lines) and `e2e/outing.spec.ts`
- `finishOuting` in `packages/core/src/rules/outings.ts`. `end()` and `flush()` in `apps/mobile/src/state/world/store.ts`
- `docs/ENGAGEMENT.md` rule E5

## What is there already
- `useRecap()` runs `outing.end` once when the campfire opens and keeps the event `outing.ended { outing, grants }`. `outing`: `startedAt`, `meters`, `purified` (species ids), `newPages`, `together`
- `useWorld.getState().stop()`: sends the metres that are still waiting (up to five seconds) as a last `walk` command, then switches the sensors off. The command counts only while there is an outing
- `player.creatures[uid]`: `speciesId`, `metAt`, `prismatic` (it sparkles), `size` (`tiny`, `normal`, `big`). `Portrait` has the property `prismatic`, `StageCreature` has `prismatic` and `size`
- `home.asleep.fullDay` = *"That was a full day. Good night!"*, in both languages

## Steps
1. **The last steps.** In `use-recap.ts` call `useWorld.getState().stop()` **before** `run({ type: 'outing.end' })`. The other way round `flush()` finds no outing and throws the metres away,
   and the step counter stays on until somebody looks at the globe again.
2. **`friends.ts`**, pure, no import from `react-native` or `ui`:
   ```ts
   export interface Met { species: Species; prismatic: boolean; size: SizeClass }
   /** Everybody who was found on this walk, each species once, and as it really looks. */
   export function metOn(walk: Pick<Outing, 'startedAt' | 'purified'>, creatures: PlayerState['creatures'], content: GameContent): Met[];
   ```
   Order and doubles as in `friendsOf` today. The look comes from the creature of this species with `metAt >= walk.startedAt`; several: a sparkling one wins, else the newest; none (it was let go already): not sparkling, `normal`.
   Use it in `FriendsCard`, in `TalkCard` and in `guestsOf` of `Campfire.tsx`, which moves into this file too. `friendsOf` goes away.
3. **The right words.** `Handshake.tsx` asks the rules as soon as it opens and shows the refusal (`refused`). For `sleepy` it has to say `home.asleep.fullDay`, as the globe does. `common.error.sleepy` is *"The Brumigos have gone to bed. Time for the
   campfire."*: right during a walk, wrong before one.
4. **Home is measured** (rule E5). In `e2e/outing.spec.ts`, on each of the four cards: width times height of the control *Home* is larger than that of every other `role="button"` of the page. At 390 and at 320 points.
5. First lines of `en/outing.ts` and `es/outing.ts`: *Texts for the handshake and the campfire.* Map, daylight and sunset live in `home.ts`.

## Easy to get wrong
- The effect in `useRecap` can run twice in development: `stop()` belongs behind the check of `ended.current`, like the command
- The guests are chosen before the walk ends (`useState(() => guestsOf(...))`). That stays: after the end `player.outing` is null
- `useAwake()` for both screens comes with T-025, the card with a story with T-036, `ThumbPad` moves with T-041: not here

## Done when
- [x] `outing.test.ts`: `metOn` for nobody, the same species twice with one sparkling, one that was let go, a species that the content does not know; `guestsOf` with eleven friends, a buddy who was found today, no team
- [x] e2e: `await g.walk(23)` and at once the campfire: no metre is lost (`player.stats.meters` is at least 22), and `world.sensors` is `idle`, both from `await game.state()`. `g.befriend('snoozle', { prismatic: true })` sparkles at the fire.
      A kid whose minutes are used up (the test sets `player.day.activeMs` in `g.stores.game`) reads the sentence of a full day at once, and has a door to the garden or back
- [x] Pictures of the changed states were looked at in both languages
- [x] `npm run check` is green

## Where it stands
Done on 29 December 2026 together with the globe. The campfire uses `OnStage` now (that was step 4 of T-022).
