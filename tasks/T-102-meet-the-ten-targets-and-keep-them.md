---
id: T-102
title: Meet the ten targets of the balance, write down what was measured, and let a machine keep them
phase: 2
tier: opus
size: M
area: content
status: taken
since: 2026-12-30 01:00
by: 2026-12-30-a
needs: []
files: [packages/core/src/balance.ts, packages/content/src/*, packages/content/test/family/*, tools/simulate/targets.ts, tools/test/simulate.test.ts, docs/GAME_DESIGN.md, .github/workflows/balance.yml (new), docs/ENGAGEMENT.md]
verify: npm run simulate && npx vitest run --project tools simulate && npm test
parts: []
---

## Goal
`npm run simulate` lets two hundred model families play for 60 days with the real rules and says whether the ten targets of `docs/GAME_DESIGN.md` 16 are met. It is the exit test of phase 2, but nobody has written down what it said the last time, and no workflow runs it: a small change of a number can make globe 1 twice as long, and all tests stay green. After this task the result stands in the document, and a change that misses a target turns red.

## Read first
- `docs/GAME_DESIGN.md` 16, then `tools/simulate/targets.ts` and `numbers.ts`: the ten targets and how they are counted
- `packages/content/test/family/habits.ts`: ten habits (`three` is the usual child), `LONG_ROADS`, `FREE_TWIN`, `DRY_TWIN`
- `packages/core/src/balance.ts`: every number has its reason beside it. `docs/ENGAGEMENT.md` E1 to E3: what no number may ever do

## What is there already
- `npm run simulate`, with `--families=20` (per habit), `--days=60` (at least 30), `--threads=`. Prints one line per habit, one per long road, then the targets, and ends with 1 when one is missed. The same code gives the same result: luck comes from the number of the family
- `packages/content/test/finish.test.ts` runs in every `npm test`: one child frees all globes, no page needs money. It does not know the other targets
- What usually moves a target:

  | Target | Look here first |
  |---|---|
  | Creatures per outing 5-8 | `spawn.walkByEveryM`, `spawn.activeShare`, `light.metersPerLight`, `light.cost`, `light.handshake` |
  | Pages in week 1: 14-20 | `spawn.weights`, `spawn.offHoursFactor`, `spawn.awayFactor`, `spawn.regionStarFactor` |
  | Globe 1 in 18-26 days | goals of the stages in `packages/content/src/realms/cozy-hollow.ts`, `walkGoals` |
  | First Glow-Up in outing 2 or 3 | `creature.hearts` (the first two), `creature.starter`, `creature.levelThread` |
  | Buttons left 10-25 % | `creature.levelButtons`, `reward.*Buttons`, prices in `packages/content/src/offers.ts` and `items.ts` |
  | First try at least 85 % | `match.foePower`, `match.courage`, `match.toughGlow`, `toughness` of the guests in the stages |
  | All globes for free | the last column of the long roads names the stage with most tries |
  | Paying: at most +10 % met, +3 % strength | `light.passCapBonus`, `shortcutsPerDay` and the packs in `offers.ts`. **Only ever downwards** |

## Steps
1. **Measure.** Run it as it is, keep the whole output in your journal page with the short id of the commit.
2. **Two targets more**, in `targets.ts` and in the document, because the two families for whom we promise most are played but never asked:
   - *Gentle mode*: days for globe 1 with the habit `gentle` at most a third more than `three` (the median of both)
   - *A four-year-old*: Cheer-Offs of `little` won at the first try, at least 75 %; three tries at most for any of them
   Reason: `docs/ENGAGEMENT.md` and `SAFETY_CONCEPT.md` say that children who cannot walk much play **fully**. When the first measurement is far away, repair the numbers, not the target.
3. **Repair what is missed**, one number after the other, the smallest change that is enough. Prefer content (goals, prices) to rules, and rules that act on one target to rules that act on five. After each change the whole run, not only the target that you wanted. When two targets pull at the same number, say so in the comment beside it.
   **Seen on 24 December, look at them first:** the guardian stages are the hardest point of the whole balance, 71 to 75 % at the first try; a rough count then gave far less for single ones (`ck-12`, `sl-12`, `dl-12`, `hf-12`), and Loafenstein is the hardest single meeting. `dl-06` asks for a walk of 3,800 m, the guide says 3 km at most for a guardian and less before. Moondesto is rare, only at dusk and only for 17 days: can a family find it at all?
4. **Look past the medians.** For the usual child, `little` and `gentle`: is there a day without anything new in the first week, a week without a page before day 40, an outing in which nobody was helped? Fix the cause or write a task.
5. **Write it down.** The table of section 16 gets a column "Measured", above it one line with date, commit and command. In every text that names one of the numbers you changed (`git grep` for it: GAME_DESIGN, STORY_BIBLE, `docs/store`, the texts of items), correct it.
6. **`.github/workflows/balance.yml`**: on a push that touches `packages/core/src/**`, `packages/content/src/**`, `packages/content/test/family/**`, `tools/simulate.ts` or `tools/simulate/**`, and by hand. `npm ci`, `npm run simulate`, the output into the summary of the run (`tee -a "$GITHUB_STEP_SUMMARY"` inside of a code fence, with `set -o pipefail`). Give it 30 minutes. If the computer of GitHub needs more than 15, use `--families=10` there and say so in the document. The versions of the actions as in `ci.yml`.

## Easy to get wrong
- **Do not change a target because it is missed.** A target changes only with a reason that a family would understand, written into section 16
- No number may bring back what the charter forbids: a gift for a new day, a loss after a pause, more luck for money. `packages/core/test/charter.test.ts` holds that; never weaken it
- `packages/core/test` and `apps/server/test` have expected numbers in them. Where one fails, read whether it means the number or the rule: only numbers may be adapted, in the same commit
- Phone and server must have the same numbers. Today nobody has an older app; after the first test families every change here has to wait for a release of the app and the server together. That is why this comes **before** wave 1
- The model families are "not very clever and not very lucky, on purpose" and play without a map: how long real children need, wave 1 shows (T-004). Do not tune finer than about 10 %
- `npm run simulate -- --globe=<id>` and `-- --festival=<id>` came back on 30 December. They are a quick look for whoever writes a globe or a festival. A number that is right for one globe alone can be wrong for all, so the full run is the judge

## Done when
- [x] `npm run simulate` ends with 0 and shows twelve targets
- [x] Section 16 has the measured values with date and commit, and the output is in the journal
- [ ] A commit that sets `spawn.walkByEveryM` to 300 turns `balance.yml` red. Take it back
- [x] The row E2 of `docs/ENGAGEMENT.md` does not name `T-102` any more, and a sentence above the table says who watches the 10 %. Otherwise `tools/test/charter.test.ts` is red as soon as this task is done
- [ ] `npm run check` is green

## Where it stands
Everything is built. The second pair of eyes is missing. One open box needs a push by hand, the other one a quiet folder for the whole `npm run check`.

- **Works:** twelve targets, all met; the run prints a second table with what medians hide (`tools/simulate/quiet.ts`). `balance.yml` runs on GitHub in about a minute with all families, so `--families=10` was not needed.
  Measured values: section 16 and *Measured* in [the journal](../docs/journal/2026-12-30-a.md). Reasons: *Decided* there.
- **Changed numbers:** walking goals of globes 2 to 8, the album stages `hf-08`, `ea-09`, `sl-07`, `dl-09`, the guests of `sl-12`, `dl-10`, `dl-12`, the patience of five guardians, `BALANCE.match.advice.soft`. `finish.test.ts` keeps a gate at
  2.1 km and a globe at 8 km. No expected number in the tests of core, server or app had to change.
- **The open box "turns red":** `spawn.walkByEveryM = 300` does **not** miss a target, see the journal. What does: `levelButtons` with 21 instead of 42 in `balance.ts` (51 % of the buttons left). In a copy of the repository that ended with 1. On GitHub
  nobody has seen it red yet: that needs a commit of its own, which is taken back at once. The step has `set -o pipefail`, so the `tee` cannot hide the 1.
- **`npm run check` as a whole** was not run, because several people work in one folder. Green one by one: types, biome on these files, all tests of core, content and tools, `play` and `live-line` of the server, the stages, stories and
  Cheer-Offs of the app, `content:check`.
- **Look at this first:** `npm run simulate -- --globe=snowdrift-lane --families=12`. Avalaunt is still the hardest guest: one child in twelve needed five tries. And a four-year-old needs 33 days for globe 1, the usual child 23, because
  the gates of a stage are the same for all legs (quests know `walkFactor`, stages do not). No target speaks about that; wave 1 (T-004) will show whether it is too long.
