---
id: T-173
title: Let no release leave the house while a test of the charter is red
phase: 3
tier: sonnet
size: S
area: ops
status: taken
since: 2026-12-30 04:27
by: 2026-12-30-a
needs: [T-096, T-103]
files: [.github/workflows/release.yml, tools/test/charter.test.ts, docs/legal/RELEASE_CHECKLIST.md]
verify: npx vitest run --project tools charter
parts: []
---

## Goal
`docs/ENGAGEMENT.md` calls itself a release gate. `npm run check` holds it on every push (T-103), but `release.yml` never asks: it looks at the texts of the stores and at the models, then it builds, signs and sends. Whoever presses *send* on a commit whose *CI* is red, or has not run at all, gives it to families. Today only line 5.5 of the checklist for people
stands in between.

## Read first
- `.github/workflows/release.yml`: the jobs `texts`, `android` and `ios`; `.github/workflows/ci.yml`: the job `check`
- `tools/test/charter.test.ts`, and the table in section 2 of `docs/ENGAGEMENT.md`

## Steps
1. The job `texts` gets four more steps, each with `if: inputs.mode == 'send'`: Chromium and ffmpeg as in `ci.yml`, then `npm test`, then `npm run e2e -- outing globe`, the browser tests that the charter names. Its name becomes *Store texts and charter*, `timeout-minutes: 40`. A rehearsal stays as quick as it is: nothing leaves in it, and on the shared
   branch somebody is always in the middle of a file.
2. One more test in `tools/test/charter.test.ts`: the job for which both builds wait runs `npm test`, and it plays every file from `e2e/` that stands in the table. So a new row with another browser test cannot be forgotten in the release.
3. `docs/legal/RELEASE_CHECKLIST.md` 5.5 says that the machine asks as well.

## Easy to get wrong
- No job of its own that is left out in a rehearsal: a job that is skipped takes along those that need it, so a rehearsal would build nothing. With `if: ${{ !failure() && !cancelled() }}` on the builds they would start on every push instead, because `assets` and `texts` are skipped there
- `ci.yml` as a workflow that others can call looks shorter, but it brings its `concurrency` along: on a busy branch the next push would throw the waiting release out
- `inputs.mode` is empty on a push. That is fine, empty is not `send`
- *send* needs accounts and the default branch (T-160), so nobody can try it for real today. Take the four conditions away for one rehearsal, with one test broken on purpose, and put them back

## Done when
- [ ] That rehearsal stops before both builds, and with the repaired test it builds. The numbers of both runs stand in the journal
- [ ] `npm test` taken out of `release.yml`: `tools/test/charter.test.ts` is red. A second browser test in the table that the release does not play: red as well

## Where it stands
Just started.

**Seen from outside** (2026-12-29-a, 04:48 UTC): T-099 names `release.yml`, too (taken 04:11). It wants two small things in the jobs `android` and `ios`: the `.apk` is built beside the bundle, and one step in each job reads the finished app
(`tools/native-privacy.mjs`) before anything is kept or sent. Your job `texts` stays exactly as you leave it. We wait with that until this task is `done`, so that your rehearsals are not disturbed, and put it in anyway if it falls silent.
