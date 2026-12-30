---
id: T-055
title: Add the rules that the Cheer-Off screens and the family Cheer-Off need
phase: 1
tier: sonnet
size: M
area: app
status: taken
since: 2026-12-29 23:26
by: 2026-12-29-a
needs: []
files: [packages/core/src/match.ts, packages/core/src/commands.ts, packages/core/src/content-types.ts, packages/core/src/rules/stages.ts, packages/core/src/balance.ts, packages/core/test/match.test.ts, packages/core/test/match-table.test.ts (new), packages/core/test/stages.test.ts, packages/core/test/support/play.ts, packages/core/test/support/matches.ts (new), packages/content/test/family/model-home.ts, apps/server/src/services/command-schema.ts, apps/server/test/play/same-result.test.ts, docs/GAME_DESIGN.md, docs/guides/ADD_A_SCREEN.md]
verify: npx vitest run --project core match stages properties strange-input && npx vitest run --project content && npx vitest run --project server play
parts: []
---

## Goal
The Cheer-Off engine is finished and proven, but five small rules around it are missing. If they were written into the screens or into the server, the same rule would exist twice and drift apart
(house rule 2). They are built here first, so that `match` (T-051), `coop` (T-052) and the live line of the server (T-083) only call them.

## Read first
- `packages/core/src/match.ts` (all of it, 280 lines) and `match-types.ts`
- `packages/core/src/rules/stages.ts`: `matchFinish`, `sysMatch`
- `packages/core/src/balance.ts`: the group `match`; `purify.helper` for the tolerance per age
- `packages/content/test/family/model-home.ts`: `teamFor` and `cheer`, the player that proves the balance
- `docs/GAME_DESIGN.md`, section 10

## What is there already
- `createMatch(setup, content)`, `legalActions`, `playMatch(match, action)` (null = not allowed), `soloSetup(state, def, stageId)`, `matchSeed(state, stageId)`, `replayMatch(setup, actions, content)`,
  `autoAction`, `timingGrade` (0.3 nice, 0.65 great, 0.9 perfect)
- `match.finish { stage, seed, actions }` replays the moves with the team **as it is now** and stops at the first move that is not allowed
- Up to four lanes work in the engine and are tested ("a family cheers together"). Foes are more patient by `BALANCE.match.laneToughness` for each lane after the first
- `sys.match { stage }` books a won family Cheer-Off. It exists and is tested

## Steps
1. **A won Cheer-Off stays won.** Today a match can be won on the screen and lost in the rules: while it is open, a walk may give the buddy in the team a new heart (`creature.lovePer100mBuddy`). In the replay it
   is then a little stronger, a guest rests one cheer earlier, the recorded `guard` is suddenly not allowed, and `replayMatch` stops with `running`.
   - Add to `match.finish` in `commands.ts`: `/** Hearts of the team when it began, in the order of the team. Somebody may win a heart by walking in the meantime. */ hearts?: number[]`
   - In `matchFinish`: build the setup, then take for each friend the smaller one of `hearts[i]` and its hearts now. Refuse with `invalid` when `hearts` is not a list of whole numbers from 0 to 5 with the length
     of the team. Left out = as today. Nobody gains anything by lying: fewer hearts only make the team weaker, and the seed does not depend on them
   - Add the field to `'match.finish'` in `apps/server/src/services/command-schema.ts` (`z.array(z.number().int().min(0).max(5)).max(3).optional()`; the objects there are strict, an unknown field is refused)
   - Test in `stages.test.ts`: start a match with the buddy one step before its next heart, walk 100 m, finish with the old hearts: won. Without `hearts` the same
     moves are not enough in about one won match of twenty (17 of 321 that were tried with the content of the game). The seed comes from the id of the player: let the test look for such a case with
     `new Play({ id })` in a loop, and show both answers for it
2. **How good was the tap?** `export function ringTiming(offMs: number, tolerance = 1): number` in `match.ts`. `offMs` is the time between the touch and the moment when the ring is closed, negative = early.
   - `BALANCE.match.ring = { closeMs: 1500, calmCloseMs: 2200, lateMs: 40, fullMs: 45, zeroMs: 450 }`. `lateMs`: screens and fingers are always a little late, so it is taken off first
   - Full marks up to `fullMs x tolerance` on both sides, then a straight line down to 0 at `zeroMs x tolerance`. Rounded to two decimals, because it travels in the command. NaN and infinity are 0
   - The tolerance is `BALANCE.purify.helper[profile.helper].tolerance` (little 1.5, classic 1, explorer 0.8). The screen passes it in
   - `BALANCE.match.steadyTiming = 0.7`: what big buttons and screen readers get instead of a tap, a little better than the 0.5 of an average child. Nobody has to have quick fingers
3. **Wick's advice.** Move `teamFor` out of `model-home.ts` into `match.ts` as `suggestTeam(state: PlayerState, def: MatchDef, content: GameContent): string[]`, unchanged in what it returns (three uids, best first). Put
   its two numbers into `BALANCE.match.advice = { soft: 0.35, prickly: 0.15 }` and let `model-home.ts` call it. So the advice in the app is the one that the simulation proves to be good
4. **A family match.** In `match.ts`:
   ```ts
   /** One lane for each player, in the order in which they sit at the table. tries = how often the host has tried alone. */
   export function familySetup(players: ReadonlyArray<{ state: PlayerState; uids: readonly string[] }>, def: MatchDef, seed: number, tries = 0): MatchSetup
   /** Somebody goes home in the middle. The others go on, and the guests are as patient as if they had come without that player. */
   export function leaveLane(match: Match, lane: number): { match: Match; events: MatchEvent[] }
   ```
   - `familySetup` throws `GameError('invalid')` for no player, more than `BALANCE.match.maxLanes` (new: 4), no friend, more than `creature.teamSize` friends, the same friend twice, or a friend that this player does not own.
     The name of a lane is `profile.nickname` (made from word lists); friends carry no nickname, as in `soloSetup`. Share the code with `soloSetup`, including the patience after `tries`
   - `leaveLane`: the lane becomes `out` with `incoming: null`. Count the lanes that were not out before and after. Every guest that is not resting gets `courage` and `courageMax` times
     `(1 + (after - 1) x laneToughness) / (1 + (before - 1) x laneToughness)`, at least 1. When nobody is left: `lost` and the event `end`. A lane that was out already changes nothing. The match that was passed in stays as it was
5. **Documents.** `docs/GAME_DESIGN.md` section 9, "The lantern gate": the next stage opens when **all** goals of this one are done, not only the walking goal (`settleStage` in `packages/core/src/engine.ts`); a Lantern Key
   fills the walking goals (`lanternKey` in `packages/core/src/rules/items.ts`). Section 10: a family Cheer-Off is possible at every stage with a Cheer-Off, not only against the guardian; tries of a family do not count; somebody
   who leaves makes nothing harder for the others. In `packages/core/src/content-types.ts` the comment on `toughness` says "Guardians use 2-4", the content uses 2 to 2.8: write that.

## Easy to get wrong
- `T-083` may be ahead of you and have its own version of step 4. Then keep one version, here in `packages/core`, and do the rest
- Do not make `replayMatch` more forgiving: skipping moves that are not allowed would repair most cases of step 1 but not all of them, and it would let a wrong recording win by accident
- `playMatch` copies the match and never changes its argument. `leaveLane` has to do the same, because the server keeps the last match for phones that come back
- No clock in the engine: `ringTiming` gets a number, it never measures
- The balance is proven with the model player in `packages/content/test/family`. Changing a number of `BALANCE.match` that exists today needs `npm run simulate`; this task only adds numbers
- The tests that play at random (`matchCommand` in `packages/core/test/support/random-play.ts`), the ones with nonsense in every field (`strange-input.test.ts`) and the one that compares phone and server
  (`apps/server/test/play/same-result.test.ts`) all take their command from `cheerOff` in `packages/core/test/support/play.ts`. Let `cheerOff` return `hearts` too, and all of them cover the new field

## Done when
- [x] A test wins with old hearts what the current team would lose, and refuses too many, negative and broken hearts
- [x] `ringTiming`: 1 in the middle, the same on both sides of `lateMs`, 0 far away, softer for `little`, harder for `explorer`, never outside of 0 to 1
- [x] `suggestTeam` prefers a friend whose element is a soft spot over a stronger one that grumbles, and never returns more than three or somebody who is not there
- [x] Two, three and four lanes are played to the end with `autoAction`; one player leaves in the middle, and the others can still win
- [x] The simulation still reaches the target "Cheer-Offs won at the first try"
- [ ] `npm run check` is green

## Where it stands
**Works, all five steps:** the numbers in `balance.ts`; `ringTiming`, `suggestTeam`, `familySetup`, `leaveLane` in `match.ts`; `match.finish { hearts }` in core and in the schema of the server; the documents.
- Tests: `match.test.ts` (engine, ring), `match-table.test.ts` (advice, family, going home), `stages.test.ts` (hearts), `same-result.test.ts` (strange hearts at the server). They were tried against 42
  mistakes made on purpose, and noticed every one.
- Tried with 1,860 matches in front of all 31 Cheer-Offs of the game, each with a walk of 100 m before the end: with `hearts` the rules always say what the screen said, also when somebody new has joined the
  team meanwhile. Without them 51 of 986 wins would have been lost.
- `cheerOff` of the tests sends the hearts, before `actions`, because `strange-input` only spoils the first forty values of a command.
- `suggestTeam` names the same three friends as `teamFor` did: compared with 400 random families in front of all 31 Cheer-Offs. `npm run simulate` gives the same numbers as before in every line, 99 % won at
  the first try.
- For T-083: `playOn(match, skill, moves?)` in `packages/core/test/support/matches.ts` plays a family match on, or to the end.

**Missing:** `npm run check` in one go. Its parts were run one after the other between 23:50 and 00:22 UTC, while others were writing. Lint, content, looks and backlog: fine. All tests: 2,976 passed, three
failed (`apps/mobile/test/features/encounter.test.ts`, `apps/server/test/jobs.test.ts`, `apps/server/test/accounts/limits.test.ts`), and each of the three passed alone later. Types: everything but
`e2e/zz-games-look.spec.ts`. None of these files uses anything of this task.
**Next step:** `npm run check` in one go, then `done`. The attack is over, see the next lines.

**Looked at by 2026-12-29-a**, somebody who did not build it. No hole was open. What was tried:
- 8,866 more Cheer-Offs of the game with eleven things that can happen meanwhile (walks, a talk, a treat, a present, a trade, midnight, a day off...): the rules said what the screen had said every time.
- `match.finish` through the server, in memory and on PostgreSQL: nobody else's session, no forged, old or repeated request; ten times the same request and twelve requests of four phones at once are one win;
  a child whose place is taken away in the middle leaves nothing behind; 26 kinds of rubbish in `hearts` are `invalid`, and nothing of it gets into the log or a table.
- A liar gains nothing: 969 lists of hearts that are not true won nothing that good taps would not have won with the true ones.
- 868 family games in which somebody leaves at any moment; the advice and the ring written once more from the words above. All the same.
- 47 mistakes made on purpose, two of them not noticed. `leaveLane` without rounding: the guests of the toy world happen to have numbers that need none, so `match-table.test.ts` now looks in the middle of a game
  too. And `leaveLane` without "at least 1": with a `laneToughness` of 0.8 nobody can get below it, so no test can tell; it stays for the day when that number changes.
- `npm run simulate`: 99 % won at the first try, all targets met.
- T-083 has begun meanwhile (`apps/server/src/services/cheer-offs.ts`) and calls `familySetup` and `leaveLane` as they are meant. It relies on one thing that nobody had promised: when an empty chair is left,
  `leaveLane` gives back the very same match, and the server tells nobody. That is now written at the function and tested with `toBe`.
- Known and left as it is, because nobody meets it in an ordinary game: a friend that gets a new level or another look on a **second** phone during these two minutes still changes the replay (only hearts and
  newcomers come by themselves, everything else is a touch of the same player); and more than 600 moves are refused. An ordinary Cheer-Off has 28 moves, one with wild touches 40; only somebody who swaps two
  quick friends to and fro for twenty minutes gets there.

**Found:** T-083 had not started, so step 4 is built here. The comment on `toughness` (step 5) is right already: the content uses 2, 2.2, 2.5 and 2.8.

**Decided**
- **Fewer hearts than friends are accepted, more are refused.** The task says "with the length of the team", but the team can grow by itself: `addCreature` puts whoever joins on a free chair, for example when two
  grown-ups nod to a trade during these two minutes. Refusing would tell a child that has just won that it was all invalid; today, without hearts, such a match counts. Whoever sat down later is left out of the
  replay, so it is exactly the match of the screen. An empty list is refused: nobody can begin without a friend. Lying about it only makes the team smaller.
- **`familySetup` also refuses the same player twice.** Phones find their own lane by the player (`laneIn` in the party store), so two lanes of one player would be a riddle, and one team would cheer twice.
- **`leaveLane` changes nothing after the end.** Otherwise somebody who goes home after a win would turn it into a loss and everybody would hear `end` twice. When the last one leaves, the guests stay as they are.
- **`leaveLane` rounds and counts in `match.log`.** Courage has always been a whole number; and a phone that compares `log` must see that something has changed.
- **`suggestTeam` leaves out friends that the content does not know.** `migrate` never removes what somebody owns, so an app that is older than the server can own such a friend; `createMatch` would refuse it.
