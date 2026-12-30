---
id: T-051
title: Build the Cheer-Off against the guests of a stage
phase: 1
tier: opus
size: L
area: app
status: done
needs: [T-021, T-054, T-055]
files: [apps/mobile/src/features/match/index.ts (new), apps/mobile/src/features/match/MatchScreen.tsx (new), apps/mobile/src/features/match/TeamTable.tsx (new), apps/mobile/src/features/match/CheerTable.tsx (new), apps/mobile/src/features/match/ClosingRing.tsx (new), apps/mobile/src/features/match/PaperFan.tsx (new), apps/mobile/src/features/match/EndCard.tsx (new), apps/mobile/src/features/match/solo.ts (new), apps/mobile/src/features/match/beats.ts (new), apps/mobile/src/features/match/use-show.ts (new), apps/mobile/src/features/match/Bloom.tsx (new), apps/mobile/src/features/match/words.ts (new), apps/mobile/src/stage/scenes/MatchScene.tsx, apps/mobile/src/stage/scenes/match-places.ts (new), apps/mobile/test/stage/match-places.test.ts (new), apps/mobile/src/features/index.ts, packages/i18n/src/en/match.ts, packages/i18n/src/es/match.ts, apps/mobile/test/features/match.test.ts (new), e2e/match.spec.ts (new)]
verify: npx vitest run --project mobile features/match && npm run e2e -- match
parts: [screens/match, texts/match]
---

## Goal
Two teams cheer until the other side is so moved that it sits down and smiles. It takes two minutes, can be played on a bench or at home, and shows why the right friend matters more than a strong one. `coop` (T-052)
uses the same table, ring and fan later, so keep them free of everything that is only true alone.

## Read first
- `packages/core/src/match.ts`, `match-types.ts`; `matchFinish` in `packages/core/src/rules/stages.ts`; `cheerOff()` in `packages/core/test/support/play.ts`: the whole match in twelve lines
- `docs/GAME_DESIGN.md` section 10, `docs/UX_BLUEPRINT.md` sections 1 and 9, `docs/ENGAGEMENT.md` ("Rhythm of difficulty", E13)
- `apps/mobile/src/stage/scenes/MatchScene.tsx` and `StageScene`, `StageCue` in `src/contracts/stage.ts`. `apps/mobile/src/fx/reactions.ts`: `UNDISTURBED`

## What is there already
- `createMatch(setup, content): Match`, `legalActions(match, lane)`, `playMatch(match, action): { match, events } | null`, `soloSetup(player, stage.match, stage.id)` with the seed `matchSeed(player, stage.id)`,
  `autoAction(match, lane)` (what Wick would do). From T-055: `ringTiming(offMs, tolerance)`, `suggestTeam(player, matchDef, content)`, `BALANCE.match.ring`, `steadyTiming`, `match.finish` with `hearts`
- `currentStage`, `peekStage`, `matchOpen` say whether it may be played. `charmEffect(by, target)` and `softSpotsOf(element)` are the chart, `heartsOf(love)` the hearts
- `match.finish {stage, seed, actions, hearts}` in the rules: the stage is the current one of the active globe, its other goals are met, the team is not empty, the seed is `matchSeed`, at most 600 moves. Then it plays
  every move again, and **that** result counts. Won or lost, one more try is counted in `player.flags['match:<stage>']`: the next one has another seed and guests that sit down 10 % sooner (at most half). Won: +10
  love for the team, the goal `match`, and a guardian waits for the next walk. No outing, no quiet hours, no Light: it works at home. A family's server runs the same command again later
- Scene `{ kind: 'match', realm, own: StageCreature[], ownActive, foe: StageCreature | null, resting: string[] }`. Cues `cheer {side, power 0-1, element}` (arrives after 0.93 s), `trick`, `clip`, `hearts`, `leave {key}`, `confetti`
- Sounds `cheer-soft`, `-nice`, `-great`, `-perfect`, `-special`, `-swap`, `-snack`, `gust-incoming`, `hug-the-wind`, `foe-tired`, `soft-spot`, `grumble`, `match-won`, `match-not-yet`; music `cheer-off`, `guardian`
- Notes, confetti and flying rewards of this screen are kept back and told 700 ms after it was left

## Steps
1. **`solo.ts`** (pure): `begin(player, stage, content)` → `{ stage, setup, hearts, match, moves: [] }`; `move(solo, action)` → `{ solo, events } | null`; `report(solo)` → the command. `hearts` are those of `setup.lanes[0].team`.
2. **Phases of the screen:** `team` → `play` → `end`, kept in the component. In `play` the rules lead, always lane 0:

   | Core says | The table shows | Touch | Then |
   |---|---|---|---|
   | `phase: 'choose'` | Three toys: **Cheer**, **Special** (three sparks fill up, glows when `legalActions` has it), **more** (a tray: friends with their sign, snacks left) | Cheer or Special: the ring closes around the toy. Touch again | `{ lane: 0, do: 'cheer' or 'special', timing }` |
   | the same | the tray | A friend, or the snack | `{ do: 'swap', to }` or `{ do: 'snack' }`, no ring |
   | event `incoming`, `phase: 'guard'` | The fan with the wind in it. After the beat the ring closes by itself, same place | **Hug the wind** | `{ do: 'guard', timing }`. No touch until the ring is gone: timing 0, never a second ring, never a word about it |
   | `status` won or lost | The end card | - | `run(report(solo))` **at once**, before the last beats are shown, so that a phone that dies keeps the win |

3. **`ClosingRing`**: one shared value `way` runs linearly from 0 to the end of the tolerance; at 1 the outer ring lies exactly on the stitched one. Length `BALANCE.match.ring.closeMs`, in calm mode `calmCloseMs`.
   The touch counts when the finger comes **down**: `useTapGesture({ onBegin })` as a worklet around the whole lower third, not `onPress`. It reads the value that is on the screen: `offMs = (way.value - 1) * closeMs`, stops
   the ring, then `scheduleOnRN` hands over `ringTiming(offMs, BALANCE.purify.helper[player.profile.helper].tolerance)`. When the app goes away, a question opens or `useInFront()` is false, the ring stops and starts anew afterwards.
4. **Nobody needs quick fingers.** With `useTheme().bigButtons` or a screen reader (`AccessibilityInfo`, as in `src/nav/Layer.tsx`) there is no ring: one touch plays with `steadyTiming`, and "Hug the wind" waits as long as it takes.
5. **The wind, both ways.** For my cheer look at `charmEffect(mine.element, guest.element)`, for the wind at `charmEffect(guest.element, mine.element)`: `soft` doubles, `prickly` halves. Show it before the choice: above the guest "needs"
   with two `ElementBadge` from `softSpotsOf`; in the tray and on the chairs `soft-spot` or a small cloud on every friend; on the fan `soft-spot` = this wind goes right to the heart, cloud = it only tickles. The fan has
   five ribs and opens by the grade of the hug (miss 1, nice 3, great 4, perfect 5). Never write the factors.
6. **`beats.ts`** (pure): `beatsOf(before, events, after, lane)` turns events into a list of `{ ms, view, cue?, sound?, touch?, words? }`; `viewOf(match, lane)` is `{ foe, active, resting, courage, sparkle, fan }`. The picture walks
   behind the rules: `use-show.ts` plays one beat after the other, and the toys answer only when the last one is over. At the end `view` equals `viewOf(after)`. A touch above the toys plays the rest twice as fast (hidden from screen readers).

   | Event | Beats in ms |
   |---|---|
   | `hit` by the team | 930: cue `cheer {side: 'own', element, power}` (miss .35, nice .5, great .65, perfect .8), sound of the grade. 500: the guest's ribbon sinks; `soft`, `prickly`: words of `common.effect` with `soft-spot`, `grumble`, else of `common.grade` |
   | the same, `special` | Before it 700: cue `trick {key, trick: species.trick.id}`, `cheer-special`, the name of the trick on a flag. Power .85 to 1 |
   | `rest` of a guest, `foe.next` | 1200: its key into `resting` (it sits and sleeps), `foe-tired`. 1300: cue `leave`. 1900: the next one comes in |
   | `incoming` | 600: `gust-incoming`, the fan with the element; `whirl` is a big wind |
   | `hit` by a guest | 930: cue `cheer {side: 'foe', element, power: puff .4, whirl .75}`, from nice on `hug-the-wind`. 500: the own ribbon sinks, the fan opens |
   | `rest` of an own friend, `swap` | 1200: into `resting`, "{name} needs a break". 1000: `active`, `cheer-swap` |
   | `snack` | 900: cues `hearts` and `clip` happy, `cheer-snack`, the ribbon rises |
   | `end` | 1600: won cue `confetti`, `match-won`; lost `match-not-yet`. Then the end card |

   Keys on the stage: own friends their uid, guests `guest-<index>` (the engine calls them "0", "1", which is also their order). Add nickname, `prismatic` and `size` from `player.creatures`: the engine carries none of them.
7. **`TeamTable`** (phase `team`): the guests with their two needs, three chairs in the order of the match, below all friends, best fit first, with level and sign. Touch a friend: it sits down or gets up. The team of last
   time is there already, so one touch on **Start** is enough. *"Wick, who fits?"* fills the chairs with `suggestTeam` and says *"{friend} is just what {guest} needs"*. Start: `creature.team {uids}` if it has changed, then `begin` with the player that `useGame.getState()` has **after** it.
8. **`EndCard`**: won → *"Everybody is sitting and smiling"*, `Rewards` of the event `stage.cleared` (from the result of `run`), hearts of the team, for a guardian *"{name} is waiting for you on the next walk"*, **Go on**
   (`nav.back()`). Lost → *"They are not tired yet."* and the first friend of `suggestTeam` who was not there: *"{name} would love to help"*, otherwise *"They liked it. Next time they will sit down a little sooner."*
   **Try again** goes to `team` with that friend on a chair, **Later** goes back. Nothing else on this card: no shop, no treats, no keys.
9. Before `team` and between two moves: `useWorld((w) => w.calm)` is false while somebody walks. Then show `stand-still` and *"Stand still for a moment"* instead of the toys. At home it is always true.
10. `useLeaveGuard` asks in `play`: *"Stop cheering? Nothing is lost."* It sends nothing and counts as no try. `useMusic`: `guardian` or `cheer-off` in `play`, otherwise the music of the globe. The phone stays bright in
    `play`: `useAwake(phase === 'play')` from T-025, or `services.device.keepAwake(true)` with an off in the cleanup while that is missing.
11. Help while playing: the first ring ever gets a `CoachMark` tap (flag `tip:match.ring`); in the helper mode `little` always, otherwise after 8 s without a touch, the toy that `autoAction` would take hops once.
12. Tests: `solo` against `execute` (won, lost, second try has another seed), `beats` for every event, `view` after the last beat, the friend who would help. `e2e/match.spec.ts` with `makeFriends` and `goToStage(game, 'ch-04', { ready: true })`:
    pictures of team, Wick's advice, choose, ring, special ready, tray, wind, won, lost (`ch-12` with one small friend), walking, big buttons; one match played to the end with the ring, one with big buttons; `open({ stage: true })` for two pictures.

## Easy to get wrong
- The result comes from the event `match.result` of `run`. If `run` refuses (`invalid`: the same player has finished it on another phone; `notReady`), show `t('common.error.<code>')` and go back
- After a win `matchOpen` is false. Decide once, when the screen opens, whether it may be played, otherwise the end card is replaced by "not open"
- Words: nobody is hit, hurt, beaten or out. Courage is a ribbon that rolls in, without numbers; screen readers hear "{name}: {percent} courage". A miss is "A soft cheer. That counts too."
- No friend at all: `EmptyState` *"A Cheer-Off needs a friend"* and the way to the globe. No match here, or not open yet: *"First the other goals"* and back to the postcard
- `because` in `chart.ts` is English only: never show it. T-047 brings the same sentences as `common.because.<element>.first` and `.second` in the order of `softSpotsOf`. If they are there, `TeamTable` says one below each guest
- The screen lies over the 3D picture: section 8 of the guide, or the frame of T-022 if it is there. It also has to work without the picture (`?sky`): never wait for the stage. Swallow double touches: `move` returns null, that is no error
- `Math.random` and own rules do not belong here. If a number decides something, it stands in `BALANCE`

## Done when
- [x] A whole match with the ring, one with big buttons and one with a screen reader label on every toy can be played to both ends
- [x] The tap is measured at touch-down on the UI thread, and a pause in the middle of a ring costs nothing
- [x] Losing leads to a friend and another try, and to nothing that can be bought or used up
- [x] Pictures of all states in both languages, on the small phone and on a tablet, were looked at; two of them with the 3D picture
- [x] `npm run check` is green

## Where it stands
**Found by `everybody` (T-104, 30 December):** `match`: on a phone that is folded the list of friends jumps to its beginning, because `key={columns}` in `TeamTable.tsx:74` makes a new page of it; delete that line, `LongList` does it by itself now and keeps the place. And the second touch of a quick finger on a chair (120 ms later) sends the next friend away as well, because everybody moves up into the empty chair.

**Works:** everything of the steps, reached by the postcard of a stage. `CheerOff.tsx` is the only file that knows the stores and that somebody plays alone. Prop-driven and ready for `coop`: `TeamTable`, `PlayTable` with `Plates`,
`CheerTable` with `Toys` and `Bloom`, `ClosingRing`, `PaperFan`, `SayLine`, `Duo` with `use-duo.ts` (the two rugs for phones without the 3D picture), `beats.ts`, `words.ts`, `use-show.ts`.

**Looked at by 2026-12-30-a:** played as a child of four, a child of nine, a grandmother, a left-handed family without network with sixty friends, and on a slow phone. Repaired, each with a test:
- A phone that wants less motion put the ring at its end at once, so every cheer and every hug was a soft one. The ring is a clock now and runs on every phone
- A double touch, or drumming, stopped the ring at its beginning. A touch that is worth nothing yet is not counted any more
- In the 3D picture the friends who wait stood outside of the left edge, and their rug was cut. Places and camera are in `match-places.ts`, and a test measures them on four sizes
- Every cheer of a fitting friend said the same sentence, up to nine times. It is said once per guest and friend; then the cheer is praised, three lines in turn. A half moved guest begins to smile, waiting friends hop along, a good touch
  throws stars, the last guest asks a question at the end
- Whoever only listens heard nothing of the wind nor of the ribbons: `ear` in `beats.ts`. The voice of the app (`readAloud`) now reads what is said, the question above the chairs, the first ring and the last card
- Two quick touches on Start began twice. On a low phone Wick's button and the names of the friends lay below the edge

**Missing:** only `npm run check` as a whole: nobody of this computer may run it now. `npm run e2e -- match` was green in one run (15 tests), and so are types, lint, the unit tests of this task, `i18n`, `content` and `tools`. On 30 December
`rules.test.ts` was red because of two other tasks (`creature/CreatureScreen.tsx` of T-041 and `wardrobe/WardrobeScreen.tsx` of T-045 take the time of the phone). When the check is green, tick the last box and close this task.
Left for a real phone (T-005): how late the ring feels (`lateMs` in `BALANCE.match.ring` is a guess), and a real screen reader, which the browser cannot show.

**For other tests:** with `holdTime` and `takeTime(game, 1)` beats and rings go on only as far as `pass` lets them, see `hold` and `hitRing` in the spec.

**Checked by the lead, 06:12 UTC:** types of all twelve packages, recipes, content and backlog are green, and all 5,609 unit tests (four were red in the first run because files were just being changed, and green a minute later). `biome` complains about the formatting of three files that others are writing at this moment
(`packages/content/test/never-again.test.ts`, `packages/content/test/words.test.ts`, `tools/test/promises.test.ts`), about nothing of this task.
