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
**Built:** the job `texts` runs `npm test`, and a new job *Charter in a browser* runs the four files that the charter names, each on a machine of its own, because one machine needs 48 minutes for all of them. Both stores wait for `texts` and for all four. `tools/test/charter.test.ts` reads these
lines, also the matrix, and is red when a file is missing or may fail without stopping anybody. `RELEASE_CHECKLIST.md` 5.5 names both jobs.

**Rehearsed twice on GitHub:** 52679228711 with a test broken on purpose (red, no store was built), 52680115809 with the whole charter: 5,185 tests green, 63 green and 3 red in the browser, no store was built. The three were no faults of the release: one is chance (`encounter:285`, T-033), one held
two thumbs by the clock (repaired), and one is a grown-up who confirms the address on another machine and stands in front of a closed store (`store:536`, T-268).

**Since 07:16 UTC a rehearsal can play the whole charter without anybody editing the file:** `[rehearse-release] [whole charter]` in the message of a commit. `charter.test.ts` accepts `inputs.mode == 'send' || …` and is red for `&&`. In the same go came what two others wanted in here: both steps of T-099 (the finished
app is read by `tools/native-privacy.mjs` before anything is kept or sent) and the job of T-113 (pictures for the store pages, `[store pictures]`).

**Third rehearsal, begun 07:43 UTC** with all three words in one message: `encounter`, `globe`, `outing` and `store` were green on GitHub (20 of 20 in the store, 44 of 45 around the globe, the one left compared a space and is repaired), and all 5,981 unit tests here. Everything has to be green, and both stores have to be built (nothing is sent). Then `done`, and tell T-099 and T-113.
**What came of it (run 52705246393, looked at 08:36 UTC):**
- Green: *Store texts and charter*, all four parts of *Charter in a browser*, *Models and sounds*, and **Google Play**: bundle and `.apk` were built, and `tools/native-privacy.mjs` has read the finished app
- *App Store* never began: *The job was not acquired by Runner of type hosted even after multiple attempts*. GitHub had no Mac for twenty minutes. That is no fault of ours and needs another try
- *Pictures for the store pages* red for the folding phones and the iPhone: the machine draws three pixels per point by hand and the tests did not wait long enough. T-113 has the answer in its hands (play with one pixel per point, and only the photo has all of them)

**Next:** as soon as T-113 has saved that, the fourth rehearsal: a save that really changes something, with `--trailer "[rehearse-release] [whole charter] [store pictures]"`. One line is new since the third: `content:check -- --frozen`, only when something is really sent.

**Seen from outside** (2026-12-29-a, 04:48 UTC): T-099 names `release.yml`, too (taken 04:11). It wants two small things in the jobs `android` and `ios`: the `.apk` is built beside the bundle, and one step in each job reads the finished app
(`tools/native-privacy.mjs`) before anything is kept or sent. Your job `texts` stays exactly as you leave it. We wait with that until this task is `done`, so that your rehearsals are not disturbed, and put it in anyway if it falls silent.

**Seen from outside** (2026-12-29-a, T-099, 06:40 UTC): your third rehearsal builds both stores, so it can prove T-099 as well. Whoever edits `release.yml` for it may put these two places in first; both were tried in a copy of today's file, and the tool has read the real apps of three native runs. If you
would rather not, nothing is lost: we do it after your `done`.
In the job `android`, in place of the line that runs Gradle in *Build*, and before the bundle is kept:

```yaml
        # aapt2 cannot read a bundle, so the same app is packed a second time as an .apk. Only the bundle is sent
        run: ./gradlew :app:bundleRelease :app:assembleRelease --no-daemon --build-cache --stacktrace
      # before the bundle can be downloaded: the very first one is carried into the store by hand
      - name: What the finished app asks for, contains and tells the store
        working-directory: apps/mobile/android/app/build/outputs
        run: node "$GITHUB_WORKSPACE/tools/native-privacy.mjs" --apk="$(ls apk/release/*.apk)" --mapping=mapping/release/mapping.txt
```

In the job `ios`, between *Archive for real devices* and *Send to TestFlight*:

```yaml
      - name: What the finished app asks for, contains and tells the store
        run: |
          node tools/native-privacy.mjs --app="$(ls -d "$RUNNER_TEMP"/app.xcarchive/Products/Applications/*.app | head -1)" \
            --entitlements="$(ls apps/mobile/ios/*/*.entitlements)"
```
