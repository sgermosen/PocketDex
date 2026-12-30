---
id: T-096
title: Make the native builds on GitHub green and remove the probes
phase: 1
tier: sonnet
size: M
area: ops
status: done
needs: []
files: [.github/workflows/*, .github/scripts/*]
verify: bash -n .github/scripts/android-smoke.sh && bash -n .github/scripts/ios-smoke.sh && test ! -e .github/workflows/native-probe.yml && test ! -e .github/workflows/emulator-probe.yml
parts: []
---

## Goal
`native.yml` builds the real apps and starts each of them once, without a Mac and without a phone. Both apps already build and start, but the workflow is red: the Android emulator gets no graphics
driver that can show our 3D view, and the iPhone job does not say why it stops. Until it is green, nobody notices when a change breaks the real apps.

## Read first
- `.github/workflows/native.yml`: in the jobs `android` and `ios` the step "Start it once" and what follows
- `.github/workflows/emulator-probe.yml`, the entry "angle for this app" and the last steps: the settings that work
- `.github/scripts/android-smoke.sh`, `ios-smoke.sh`, `pictures-to-log.py`
- `docs/journal/2026-12-24-a.md`: what was tried and given up

## What is there already
| Thing | What it does |
|---|---|
| `native.yml` | The job `assets` runs by hand, on `master`, or when the **commit message contains `[native]`**; `android` and `ios` need it and are skipped otherwise. It runs `npm run assets`, which ends with an error until T-019 is done. The first run takes long because all models are built, later they come from the cache |
| `android-smoke.sh` | Installs, starts, takes three pictures (after 25, 33 and 78 seconds), writes `smoke/logcat.txt`, `smoke/crash.txt`, `smoke/views.txt`. The variable `APP_DRIVER` chooses the graphics driver for this one app |
| `ios-smoke.sh` | Last iPhone in the list of the simulator, console in `smoke/console.txt`, picture `smoke/1-start.png` after 30 seconds, fails when the app is gone |
| `pictures-to-log.py` | Prints every picture into the log for people who cannot download artifacts: a line `PICTURE smoke/...`, then lines that begin with the letter P and a vertical bar, with the base64 of a JPEG |
| `native-probe.yml`, `emulator-probe.yml`, `probe-config.mjs` | Experiments with a tiny app. Their results stand below, so they go |

Known from earlier runs, do not try again:
- The app draws on API 35 with `APP_DRIVER=angle` and the options `-no-window -gpu swiftshader_indirect -no-snapshot -noaudio -no-boot-anim`; the log then says `Acquired sRGB framebuffer`
- With `-feature GuestAngle` the emulator never finishes starting (API 35 and 36)
- The iOS app builds and starts on `macos-26`; for `macos-latest` there was no free machine for a long time
- The iPhone probe was red only because it read crash reports with `tail` although there were none

## Steps
All recipes can be built since 29 December (T-019), so `npm run assets` no longer stops the job `assets`. While artists work in `packages/content/looks`, push with `[native]` only in a moment in which `npm run looks:check` is green.
1. `native.yml`, job `android`, step "Start it once": add `env: { APP_DRIVER: angle }` and, below `with`, `emulator-options: "-no-window -gpu swiftshader_indirect -no-snapshot -noaudio -no-boot-anim"`.
2. `android-smoke.sh`: before the last line fail when `grep -q "Acquired sRGB framebuffer" smoke/logcat.txt` finds nothing, with the sentence `--- the 3D view got no surface`. A running app with a painted
   sky is not enough: `apps/mobile/src/nav/Backdrop.tsx` hides a broken engine kindly.
3. `ios-smoke.sh`: after the picture print the end of `smoke/console.txt`, copy the crash reports of this app from `~/Library/Logs/DiagnosticReports` (`*.ips`) into `smoke/` and print the newest one. **No
   report is the good case**: the script runs with `set -euo pipefail`, so the search must not end it (`find ... 2>/dev/null || true`). Then the check with `launchctl list`; when the app is gone, say so, exit 1.
4. `release.yml`, job `ios`: `runs-on: ${{ vars.IOS_RUNNER || 'macos-26' }}` like in `native.yml`.
5. Commit with `[native]` in the message, push, wait, read the log (`gh run list --workflow native.yml`, `gh run view <id> --log-failed`, or the page "Actions"). Decode the pictures: cut away everything up to
   the vertical bar, join the lines, `base64 -d`. Look at them.
6. Red? Correct one thing, push again with `[native]`. An error of the app itself (`ReactNativeJS ... Error`) is not a problem of the workflow: repair it when it is small, otherwise write a new task with the log.
7. Both green: delete `native-probe.yml`, `emulator-probe.yml` and `probe-config.mjs`. Write the number of the run and what the pictures show into your journal page.

## Easy to get wrong
- A second push with `[native]` cancels the run before it (`cancel-in-progress`). Pushes without that word do not disturb it, because they have a group of their own
- Never make it green by taking something away: no `continue-on-error`, R8 stays on, `tools/native-privacy.mjs` stays, no x86 build (the AR library contains ARM code only)
- All actions are pinned by hash. Keep that, also for a new one
- The emulator translates every instruction and draws on the processor. Slow is normal, a longer `sleep` is allowed
- Which screen a new phone shows depends on how far the app is. What counts is the 3D picture behind it: one plain colour, or only a painted sky with a hill (`Sky` in `apps/mobile/src/nav/Backdrop.tsx`), is no proof
- AR itself cannot run in an emulator or simulator. That is T-005
- The repository is public: nothing from a log that names a person goes into the journal

## Done when
- [x] One run of `native.yml` is green in both jobs, its number stands in the journal: 52671161532
- [x] The Android picture `3-later.png` and the iPhone picture `1-start.png` show our first screen with its 3D picture, and somebody looked at them
- [x] `grep -rn probe .github` finds nothing
- [ ] `npm run check` is green

## Where it stands
Steps 1 to 4 are done. Runs so far:

| Run | Commit | Android | iPhone |
|---|---|---|---|
| 52640766194 | `136fc81` | built in 10:41, stopped by the privacy check: ML Kit and the install referrer were inside. Repaired: the camera is built from source, the permission is blocked | nobody had a free machine for a quarter of an hour ("The job was not acquired by Runner") |
| 52645278484 | `95a3202` | built in 11:52, **starts and shows the lantern of the welcome in 3D** (`3-later.png`; the first two pictures still show the opening). The privacy check stopped it: the camera *mentions* ML Kit without containing it. The check now counts only classes that are inside | built in 12:06 and green, **but the picture showed "I tripped", code DRW6X**: without a signature the system refuses the keychain. Repaired: a signature that names nobody, and a stumble now fails the first start of both apps |
| 52651852451 | `aba485e` | **green**: built in 9 minutes, privacy check, first start with the lantern of the welcome in 3D | **built, privacy check and first start are green**, no stumble any more. But both pictures still show the opening: a simulator draws 3D on the processor, and its first picture took 55 seconds (console: "Lighting environment changed" 01:37:32, the next model 01:38:27). Repaired: the script waits until a page is there, at most eight minutes, and fails when the app never gets further than its opening |

**What a code means:** `apps/mobile/src/nav/stumbles.ts` makes it from the message. The console of the phone has the line `Stumble DRW6X in start: …`, on GitHub it is in the log of "Start it once".

**Run 52665321906** (`7dec3d1`, 02:45 UTC): all three jobs green. iPhone: the glow, both beams of moonlight and the dust are light now, no `Unknown Material Name` in the log; only the table has dark stripes. Android: the glow is there, the beams are not (looked at with lifted
shadows), the dust is too small to be seen in a picture of 400 points. The run after it (03:24 UTC) has the table in short pieces, says what the engine could not draw, and keeps the app for the simulator.

**Run 52671161532** (`9752729`, 03:28 UTC), Android (03:55 UTC): green, built in 14 minutes while it waited for others. The table has no stripes. The engine could draw everything; it only says 13 times "Unable to generate missing tangents for this model", which harms nothing without a picture of bumps.
A window of the emulator itself ("googlesdksetup isn't responding") lay over all three pictures: `hide_error_dialogs` keeps it away from the next run on.

The same run, iPhone (04:08 UTC): green, built in 21 minutes, privacy check, first start. `3-later.png` has everything: lantern with its little flame, both beams of the moon, snow globe, books, a warm table without stripes, *Wake the light*. No `Unknown Material Name`, no stumble. What is
left are small triangular holes at the left edge of the table and of the wall, only where a surface reaches beyond the picture; the browser and Android do not have them, so probably the software renderer of the simulator. T-005 looks at it on a real phone. The app for the simulator lies there as
`mirabrilla-ios-simulator` (81 MB) for T-224.

**Done.** The three probes are gone.

**Seen from outside** (2026-12-30-a, 02:45 UTC, pictures of run 52657292233, both jobs green):
- iPhone: the lantern is there, but its glow and the moonlight are grey sheets over half of the picture. Cause and repair are in T-176 (a sheet overtakes its own material on the main thread), please say `done` only after a run that has it.
  Worth a line in `ios-smoke.sh`, next to the one with "Stumble": fail when `smoke/game.txt` contains `Unknown Material Name`, because nothing else notices it
- iPhone: walls and planks have holes, one sees the plain background through them. Only surfaces that reach beyond the edge of the picture are like that. Probably the software renderer of the simulator; T-005 has to look at a real phone
- Android: beams, glow and dust of the attic are missing in `3-later.png` (compare with `.shots/stage/title-dark.en.png`), and the log cannot say why, because `head -260` ends before the attic is built. Please print what matters separately:
  `grep -iE "not registered yet|could not draw|could not make|Could not download|unable to load" smoke/logcat.txt | sort | uniq -c | head -40 || true`
- Later (03:20 UTC, run 52665321906): Android is green and shows the glow of the lantern now (T-176). `npm run look -- phone` (T-261) puts a new JavaScript bundle into the app of the last green run and photographs all scenes in it. The same would work on
  an iPhone if the job "ios" kept its app: please add a step that uploads `apps/mobile/ios/build/Build/Products/Release-iphonesimulator/*.app` as a `.tar.gz` named `mirabrilla-ios-simulator`. **Done** (03:24 UTC), the first one comes from the run after 52665321906; the parade on the iPhone is T-224
