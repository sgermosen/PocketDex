---
id: T-099
title: Prove on every build what the stores ask of the native apps, and write the test sheet for real phones
phase: 2
tier: sonnet
size: M
area: ops
status: done
needs: [T-096]
files: [tools/native-privacy.mjs, tools/native-privacy/* (new), tools/test/native-privacy.test.ts, tools/test/native-privacy-ios.test.ts (new), tools/test/native-privacy-builds.test.ts (new), tools/question-in-picture.mjs (new), tools/test/question-in-picture.test.ts (new), apps/mobile/privacy-rules.json, apps/mobile/src/Root.tsx, apps/mobile/src/ui/controls/Toy.tsx, apps/mobile/test/ui/rows-that-wrap.test.ts (new), e2e/phone-layout.spec.ts (new), e2e/support/phone-layout.ts (new), e2e/support/phone-layout/* (new), package.json, package-lock.json, .github/workflows/native.yml, .github/workflows/release.yml, .github/scripts/android-smoke.sh, .github/scripts/ios-smoke.sh, apps/mobile/README.md (new), docs/legal/RELEASE_CHECKLIST.md, docs/DEPLOYMENT.md, tasks/T-005-test-augmented-reality-on-real-phones.md, apps/mobile/src/ui/controls/IconButton.tsx, apps/mobile/src/ui/game/KeeperMedallion.tsx, apps/mobile/src/features/store/OfferCard.tsx, e2e/gallery.spec.ts, docs/guides/ADD_A_SCREEN.md, docs/ARCHITECTURE.md, docs/legal/STORE_FORMS.md, tools/test/phone-layout.test.ts (new), tools/test/native-smoke.test.ts (new), apps/mobile/scripts/privacy/problems.ts, apps/mobile/test/check-privacy.test.ts]
verify: npx vitest run --project tools native-privacy native-smoke question-in-picture
parts: []
---

## Goal
A store refuses an app for a permission, a missing text or a wrong number in its manifest, and tells us so days later. Everything of this kind can be read from the finished package, so a machine
should do it on every build. What only a hand with a real phone can find out gets one sheet, so that nobody has to think of it again.

## Read first
- `tools/native-privacy.mjs` and its test `tools/test/native-privacy.test.ts`; `apps/mobile/privacy-rules.json`
- `apps/mobile/app.config.ts`; `apps/mobile/plugins/family-game.ts`: `NOT_NEEDED`, `NEEDED`
- `docs/legal/RELEASE_CHECKLIST.md` lines 1.1 to 1.6; `docs/DEPLOYMENT.md` section 4 and the table "Rules with a date"
- `tasks/T-005-test-augmented-reality-on-real-phones.md`

## What is there already
- `androidProblems({ permissions, manifest, classes }, rules)` and `iosProblems({ plist, frameworks }, rules)`: exported, pure, they get texts and answer with a list of sentences. `readAndroid(apk)` and `readIos(app)` fetch
  those texts with `aapt2`, `unzip`, `plutil`, `otool`. Called with `--apk=` or `--app=`
- Rules: `android { permissions, ownPermissions, mustBeOff, forbiddenCode }`, `ios { usageDescriptions, neverAsked, backgroundModes, mustBeOff, forbiddenFrameworks }`
- `native.yml` runs it on both finished apps; `android-smoke.sh` and `ios-smoke.sh` start them

**Proven by every green run of `native.yml`** after T-096: a release build with R8 on both systems; only decided permissions; no known tracker and no Google scanner (also checklist 1.4); the usage report of the AR
library is off; no cloud backup, no open connections, not debuggable; the app starts, does not crash and draws 3D.

**A machine can prove, and nobody does yet** (steps 1 to 5):
| What | Where it can be read |
|---|---|
| Android needs nothing but OpenGL ES 3.0; the whole list `NOT_NEEDED` is optional | `aapt2 dump badging`: `uses-gl-es`, `uses-feature`, `uses-feature-not-required` |
| Google's AR service is optional, so phones without AR find the game | `<meta-data>` `com.google.ar.core` = `optional`, in the text that `manifest` holds already |
| Lowest Android version 26, target 36 | `aapt2 dump badging` |
| Works on phones with memory pages of 16 KB | Smallest alignment of the loaded parts of every `lib/arm64-v8a/*.so` is at least 16384 |
| iPhone: no encryption to declare, AR not required, the link `mirabrilla://` belongs to us | `Info.plist`: `ITSAppUsesNonExemptEncryption` false, `UIRequiredDeviceCapabilities` without `arkit`, `CFBundleURLTypes` |
| iPhone: the privacy manifest says what `app.config.ts` says | `PrivacyInfo.xcprivacy` in the app: `NSPrivacyTracking` false, the same nine kinds of data |
| iPhone: the questions of the system come in both languages | `en.lproj/InfoPlist.strings` and `es.lproj/InfoPlist.strings` in the app = `apps/mobile/plugins/texts/en.json`, `es.json` |
| iPhone: App Attest is switched on | `apps/mobile/ios/*/*.entitlements` after `expo prebuild`: `com.apple.developer.devicecheck.appattest-environment` = `production` |
| No version for programmers (1.5) | The text `__game` is neither in `assets/index.android.bundle` nor in `main.jsbundle` |
| `LOCATION=off` asks for no position (1.6) | The merged manifest of such a build |

**Only a person with a phone:** the test sheet of step 7.

## Steps
1. **Android.** `readAndroid` also returns `badging` (the text of `aapt2 dump badging`), `script` (the bundle as `latin1`) and `libraries: [{ name, align }]`. Reading an ELF file of 64 bit: `e_phoff` = 8 bytes at 32,
   `e_phentsize` = 2 bytes at 54, `e_phnum` = 2 bytes at 56; in each entry the kind = 4 bytes at 0 (1 = loaded), the alignment = 8 bytes at 48, all little-endian. That is one small pure function `pageSizeOf(bytes)`.
2. **iPhone.** `readIos` also returns `manifest` (`plutil -convert json` of `PrivacyInfo.xcprivacy`), `texts` per language and `script`. The entitlements are a file of the project, not of the app: own option `--entitlements=`.
3. The new rules are data in `privacy-rules.json` with their reason: `android { features, minSdk, targetSdk, pageSize }`, `ios { privacyData, encryption }`. The nine kinds of data are read from `app.config.ts` in the test and
   compared, so that nobody has to keep two lists in mind. `androidProblems` and `iosProblems` answer with sentences like today (`needs android.hardware.camera, so phones without it do not find the game`).
4. **Links.** At the end of both smoke scripts, after the pictures: `adb shell am start -W -a android.intent.action.VIEW -d "'mirabrilla://join?code=BCDFGHJK'" "$package"` must answer `Status: ok`, `xcrun simctl openurl "$device"
   'mirabrilla://join?code=BCDFGHJK'` must not fail, and the app still runs after five seconds. The question for a grown-up lies over the welcome then (`useInvitations` in `apps/mobile/src/nav/Screens.tsx`): a picture of it proves that the link came through.
5. **Without the position.** A small job in `native.yml` that needs no models: `LOCATION=off npx expo prebuild --platform android --no-install` in `apps/mobile`, `./gradlew :app:processReleaseManifest` in `apps/mobile/android`, then
   no line with `ACCESS_FINE_LOCATION` or `ACCESS_COARSE_LOCATION` in the merged manifest (`find app/build/intermediates -path '*merged_manifest*' -name AndroidManifest.xml`; finding no file at all is an error, too).
6. **The packages for the stores.** `release.yml` never looks into what it sends. `aapt2` cannot read an `.aab`: build `:app:bundleRelease :app:assembleRelease` in one go and check the `.apk`. iPhone: `--app="$(ls -d
   "$RUNNER_TEMP"/app.xcarchive/Products/Applications/*.app | head -1)"`. Both checks run **before** the step that sends.
7. **`apps/mobile/README.md`**, which T-005 refers to: how a real phone gets the game, and the sheet, one column for an iPhone, a good and a cheap Android phone.
   - A "development client" is simply the debug build: `npx expo run:android --device`, `npx expo run:ios --device` in `apps/mobile` (iPhone: Mac, Xcode and an Apple account). There is no extra library for it. Only a debug build
     accepts the pretend shop and the pretend proof of `src/config.ts`. How the phone reaches the server on the computer (`EXPO_PUBLIC_API_URL`, `adb reverse tcp:8787 tcp:8787`). Mark every line that nobody has tried yet.
   - *Packs*: after the first walk switch the network off, kill the app and start the phone anew. Globe, creatures and sounds must still be there. Then an update of the app over the old one. The storage for packs was only ever tried in a browser
   - *AR*, in a bright room, a dark room and outdoors: seconds until the floor is found, true size, shadow, lost tracking, encounter, three friends, globe on the table, camera **and** creature on a saved picture. With T-097 the
     developer menu of the phone opens the page `room` directly
   - *Body*: temperature and battery after ten minutes of AR and after thirty minutes of walking; steps in a pocket; compass; haptics; both hands, big letters, screen reader
   - *System*: installing Google's AR service, saving a picture on Android below and from 11 and on an iPhone, reminder on the next day, fingerprint or face, fields above the keyboard, a code read between two phones
   - *Only with the store accounts* (T-003): App Attest, Play Integrity, buying with a test account, network recording of checklist 1.3
8. `docs/legal/RELEASE_CHECKLIST.md` 1.1, 1.4, 1.5, 1.6: write "checked by every build" behind what a machine proves now, and leave the box for the person who looks at the green run. `docs/DEPLOYMENT.md`: a row for the pages of 16 KB.
9. `docs/DEPLOYMENT.md` 1.3 asks for Android Studio and a cable. There is a way without both, and the owner should find it first: GitHub → *Actions* → *Native apps* → the newest green run → *Artifacts* → `mirabrilla-android`, signed in with GitHub.
   Unpack it on the phone, open the `.apk` and allow the browser to install it. It has no server: everybody plays as a guest, with what lies inside of the app. Say too that a store build cannot be installed over it (another signature).
10. `tasks/T-005`: `needs: [T-097, T-098, T-099]`, its goal without the sentence that AR was tested already, its steps = fill in the sheet.

## Easy to get wrong
- Every check is a pure function over text or bytes with its own test: once accepted, once refused. The sentence in the log says what to do, not only what is wrong
- The AR library brings its own privacy manifest with three lines about analytics (`docs/legal/STORE_FORMS.md` 2). They are known: the check names them as allowed with this reason, and is red for a fourth
- `aapt2` changes its words between versions (`sdkVersion` or `minSdkVersion`). Look at the real output of a run first and accept both
- The build of `native.yml` has unpacked libraries and one processor type, the one for the stores has not: the alignment is checked in both, `armeabi-v7a` does not matter for it. All libraries were fine on 29 December 2026
- Only the simulator is built without a signature: entitlements are not in that app. That is why the file of the project is read
- A rehearsal (`[rehearse-release]`) stays red in its job "Store texts" until every creature has its model (`content:check -- --complete`). The two app jobs need that one, so test the new steps with `native.yml` first
- A new permission or library is never made green by a new line in the rules alone: reason in `docs/COMPLIANCE.md`, answer in both store forms
- No secret, no address and no name in a log or in the sheet: this repository is public

## Done when
- [x] The tests refuse a camera that is required, a library with 4 KB pages, a missing Spanish text, a tenth kind of data and a bundle with `__game`
- [x] A run with `[native]` is green with all new steps, its number stands in your journal page
- [x] `apps/mobile/README.md` has the sheet, and T-005 points to it
- [x] `npm run check` is green

## Seen from outside
**Seen from outside** (2026-12-29-a, T-224, 06:31 UTC): line V1 of the sheet covers it, only its explanation in "Where to look first" can say more now: the simulator leaves out large triangles that reach far out of the picture. In the sky it is one piece, on the ground of the globe every other one (a fan around the player). A real graphics card should cut them properly;
if not, `SKY_RADIUS` in `src/stage/look/Weather.tsx`, the walls of the attic and the ground of the globe need smaller pieces. *Done, 06:38 UTC: lines V1 and S2 of the sheet and of the table below it.*

**Seen from outside** (2026-12-29-a, T-053, 09:25 UTC), please bring it along with your next native build and look at it: **the iPhone app has stopped in the 3D engine while a festival changed behind its poster** (look `iphone -g "posters-1|posters-3|screen-festival"`, 08:48 UTC,
`NSRangeException`, `-[__NSArrayM insertObject:atIndex:]: index 74 beyond bounds [0 .. 71]`, from `-[RCTLegacyViewManagerInteropComponentView finalizeUpdates:]` over `-[VRTNode insertReactSubview:atIndex:]`). Android and the browser do not do it.
Why, read in the code: React Native adds a child to a view of an older library at once only when it is the last one. Whatever comes **between** others waits until the parent changes by itself; until then nobody sees it, a child that leaves takes the wrong one along, and at last the place no longer exists.
react-viro knows that and has a cure (`VRTFabricCrashFix.mm`, `swizzleInteropChildMount`), but only `VRTARSceneNavigatorManager.mm:68` takes it, so not before somebody opens the camera room. Globe, garden and meetings live in the `Viro3DSceneNavigator`. In the log of the look its line `VRTFabricCrashFix - ENABLED` is missing.
The most children by far hang below `<ViroNode ref={streets} visible={standing}>` in `stage/globe/GlobeScene.tsx`: things and creatures near the player come and go in the middle with every few steps, so an ordinary walk may end like that, too.
**Built:** `plugins/repair-engine.ts` takes the cure when the iPhone app starts, only this one of three. `repair-engine.test.ts` holds it against the start of Expo's own template and against the library.
**Seen in the real iPhone app (T-099, 10:55 UTC): it works.** The app of the native run 52723400509 has the cure inside, Xcode took it without a word. Look `iphone-my9zpvtn`, `globe-walk`, `globe-overview`, `screen-garden`, `screen-festival` and `screen-festival-present` in one start: both festivals are there as they were drawn, the second one with *Collect*, and the app lived until the end.
With the app from before (run 52688954238, look of 08:29) the same second scene was `NSRangeException … index 74 beyond bounds [0 .. 71]`. A second look at the new app, ordered by T-053, says the same (`iphone-my9zu4yk`, 11:03 UTC): both festivals, no end. `still waits for the camera` has another reason, and the cure changes nothing about it: the globe said the same two sentences word for word before and after. The simulator reckons the light of a scene for minutes and draws a frame a minute meanwhile.

## Where it stands
**30 December, 14:05 UTC. Built, all ten steps, then attacked and repaired by somebody who did not build it. All four boxes are true.** What is there: `tools/native-privacy.mjs` with its parts in `tools/native-privacy/` and the rules, called by both workflows before anybody gets an app; two smoke scripts that ask for the question of a grown-up;
the page for real phones with its sheet; the second layout of `e2e/phone-layout.spec.ts`; the documents.

**What the attack found. All repaired, and every hole in the code has a test that was red before:**
- **Both smoke scripts were green although the app had died** before the first invitation: they opened the link first and asked afterwards whether the app runs, and a link starts a dead app again. (Before this task that was red.) Now they keep the number of the process from before the link, and it has to be the same after it.
  A report of a crash is red on the iPhone, too. And a card that lies there before anybody has sent a link is red, because then its picture proves nothing. `tools/test/native-smoke.test.ts` runs both scripts with a pretend phone: 1 good way and 10 bad ones for each system
- **An app without the word `allowBackup` was called clean,** and then Android copies everything into a cloud. The same with `dataExtractionRules` (from phone to phone since Android 12) and with `networkSecurityConfig`, which wins against `usesCleartextTraffic`. Tried with real packages of `aapt2`
- **Not every way to hide the game from a phone was seen:** `uses-feature-sdk-23`, a library, a processor for pictures, a keyboard, a screen size, a last version of Android. One rule now for all filters that Google names
- **iPhone:** a question about NFC or about the exact position for a moment was not seen, because their names begin or end in another way. Of the ways around the encryption only one was
- **`--apk` without `--mapping` said "no known tracker"** although it could not know: R8 has given all classes short names. RELEASE_CHECKLIST 1.1 told people to call it like that. Now the command refuses, and DEPLOYMENT, 4, way B has the two commands for an app from the own computer, where nobody had looked into it at all
- **A picture without a single point was "card",** so it would have been a yes. Now it is no picture of a phone
- **A switch that did nothing:** in two of nine runs an app of the emulator hung and laid its own question over our pictures, once more at 13:48 UTC, although `android-smoke.sh` had set `hide_error_dialogs`. Android reads that only when its screen changes (`tools/parade.mjs` knows it), and then it would end the game as well when it hangs. The line is gone.
  What really protects the check has a test now: the question is found under such a window (24 % paper instead of 28, it needs 20)
- **Whoever follows DEPLOYMENT 1.3 found no app:** the newest green run lay below more than a hundred grey ones. The way begins with the filter *Status → success* now. And it says who sees _App not installed_: this package is only for phones with 64 bit

Attacked without result: the second layout (question and sheet with small and large letters, the fault is found each time the rule of the toys is taken away), every reference of the sheet against the code, all other broken pictures and packages.
Left out on purpose: `NSPrivacyAccessedAPITypes` are not compared in the finished iPhone app (`pod install` adds the reasons of the libraries by itself), and a link that is only looked for and not opened (`<queries>`) is the business of the smoke test.

**Not proven yet:**
- **The lines of the sheet** in `apps/mobile/README.md` need a hand with a phone: T-005
- **The step in the job for the App Store:** GitHub had no Mac for it in the third rehearsal of T-173 (52705246393, cancelled at 08:23 UTC), while the one for Google Play has read the real app between *Build* and *Check the signature* and is green. It is the same command as in the native run, only with the archive for real phones and its file of entitlements.
  The one thing that is another in there, the AR engine for real iPhones (`ViroKit.xcframework/ios-arm64`), was searched by hand for all 24 forbidden names (12:31 UTC): none of them is a false alarm. The next rehearsal of T-173 shows it. What to do on a day without a Mac stands in DEPLOYMENT, 4, way A
- **The newest rule** (`forbiddenTexts`, 13:32 UTC, a wish of T-275): an Android app whose sound library has not got the repair for the buttons of the headphones is refused. Seen with real packages of `aapt2`, not yet with the real app: the next native build is the first

**`npm run check` (box 4):** green in one go at 10:06 UTC, and on GitHub at 11:08 UTC (52737370700, without the browser tests). After the attack, from 13:02 to 13:15 UTC: types, recipes, content and backlog green, 7,070 unit tests passed, all of this task among them. Red and not from here: the lint of two files that somebody was just writing (`tools/test/wrong-clock.test.ts`, `apps/mobile/plugins/repair-sound.ts`),
`gestures.test.ts` (the flat globe of T-037 is being built), three of `parade.test.ts` (T-265: an old line about full memory in the log of this kernel), and one of `live-check.test.ts` that ran out of its five seconds on the busy machine and is green alone.
**The engine of the iPhone has its cure and lives** (10:55 UTC, the last remark under *Seen from outside*): before, a festival that changed behind its poster ended the app.

**What the native runs have shown**
| Run | Result |
|---|---|
| 52682720824, 05:26 UTC | Green. Both real apps are read without a false alarm: Android 26 to 36, OpenGL ES 3.0, everything else optional, all 46 libraries on pages of 16 KB or more; iPhone from 16.4, SDK 26.5, nine kinds of data and the three known ones of the AR library, seven questions in both languages; three merged manifests without the position. **Its step 4 had proven nothing:** the system took the link, and in the picture nobody had been asked |
| 52688954238, 06:29 UTC | **Green in all four jobs with every step.** Now the scripts wait for the question and are red without it: asked after 24 and 56 seconds on Android, 88 and 15 on the iPhone (first the open game, then the invitation that starts it). Its pictures showed a card as tall as the phone, without title and reason: the fault below |
| 52695952648, 07:05 UTC | Android green (22 and 23 seconds, the card is whole). **No answer for the iPhone:** GitHub had no Mac ("not acquired by Runner"), so it counts as red |
| **52707348363**, 07:57 UTC | **Green in all four jobs, with the new toy.** A grown-up is asked after 25 and 13 seconds on Android, 127 and 41 on the iPhone (the script waits for up to 600). The whole card is there each time: title, reason, sum, keys, *Cancel* |
| **52723400509**, 09:41 UTC (commit `692b2707`) | **Green in all four jobs, with the cure for the engine of the iPhone and our first own module** (`hidden-window`, T-205: it asks for nothing). Asked after 24 and 36 seconds on Android, 83 and 16 on the iPhone, the whole card each time. The attic stands turned in its pictures: that is where every camera begins, and the simulator draws one frame a minute while it reckons its light. The run before shows the same at 8:42 |
| **52746772567**, 12:08 UTC (commit `ebe18ed1`, the build of T-295) | **Green in all four jobs with the repaired smoke scripts.** The game keeps its process with the first link, nothing lies there before it, and no report of a crash. Asked after 31 and 58 seconds on Android, 93 and 18 on the iPhone |
| 52754700017, 12:57 UTC (commit `685ea17a`, the build of T-295) | The first one with the stricter checks. Android is green with everything, without a false alarm: the app names all four sizes of screens, and it is asked after 37 and 66 seconds. **No answer for the iPhone:** GitHub had no Mac once more (13:22 UTC), so it counts as red |
| **52759565744**, 13:26 UTC (commit `31461e83`, the build of T-275) | **Green in all four jobs with the stricter checks and the repaired scripts,** no false alarm on either system. Asked after 38 and 61 seconds on Android, 131 and 19 on the iPhone. All ten pictures were looked at: nothing of ours lies there before the first invitation, the whole card after both. Over the first one of Android an app of the emulator says that it hangs |

**A phone does not lay out like the browser in which we build** ([ADD_A_SCREEN, 15](../docs/guides/ADD_A_SCREEN.md#15-the-flow-in-the-browser)). Four habits of React Native, each held by a test now:
1. *A box without a height of its own takes all the room as soon as something in it may grow.* The face of every toy does. So a `Button` that hugs its word took the whole page in *settings, stage, species, quests, match, placeGlobe, coop* and *glowUp*, in every question and in *Where the globe stands*, on the very first day. Since 07:12 UTC the box of a toy keeps to the rules of the
   browser (`Layout` in `ui/controls/Toy.tsx`). Seen in the real Android app at 07:37 UTC (`phone-my9ssftm`): six pages, line for line as in the browser. Between 06:24 and 07:12 the whole app kept to those rules, and that broke *handshake* and *approvals*
2. *A row that should wrap never does* when exactly one thing in it may both grow and shrink. Four of 47 rows had it: the bottom of an offer, `Row` (T-104: with large letters no switch moved below its words), `Trouble` (T-062) and the name of a friend in the garden (T-268). One word each, all repaired
3. *A text of one line becomes a dot* when its box is lower than its line, because a phone makes its letters smaller until it fits, also into the height, and a line with a `lineHeight` never gets lower. Seen in the real Android app with the largest letters (`phone-my9wfq53`, 09:01 UTC): the level beside the face. The lead of the other account found it in the same
   quarter of an hour, has repaired the badge, the bag and the round button, and lets the browser draw the dot as well (`ui/text/shrink.ts`). Of 78 such texts 17 lie in a box with a height. Three more were too low, the parcel (T-062), the word on the lantern of `big-breaths` (T-034) and the words in a ribbon (T-274). All are repaired, and the tool says so (11:05 UTC)
4. *A row that wraps is measured too low* when something in it asks for a `height` under its own `minHeight`. Only round buttons under 51 points did: the pages of the workshop were 9 points lower, and the arrows on the map of *Where the globe stands* were eggs of 48 x 51. Repaired in `ui/controls/IconButton.tsx` (10:13 UTC, looked at)

**Everything was looked for once more with the finished tool** (10:12 and 11:34 UTC, on GitHub): all 38 screens on a usual phone with letters of 1, 1.15, 1.3 and 2, on a small one with 1, 1.3 and 2, and eleven pages of the workshop with 1, 1.15 and 2. Nothing is different on any screen of the game; in the workshop only the round buttons and the ribbon, both repaired since.

`e2e/phone-layout.spec.ts` (`npm run e2e -- phone-layout`, six tests, three to four minutes) lays every screen out a second time with Yoga, the engine of the phones, on a small phone with large letters, and `e2e/gallery.spec.ts` the pages with every building block, with usual letters and the largest ones. Two of its tests have to find something: *Where the globe stands* without the rule of the toys, and the level on the badge as it was. It takes the styles that the app has
written out of React and lets the browser measure the letters (`e2e/support/phone-layout.ts`, `phone-layout/*.mjs`). It needs `yoga-layout` 3.2.1 (MIT, by the makers of React Native, no dependencies, only for tests): `npm ci` once. `apps/mobile/test/ui/rows-that-wrap.test.ts` reads every row. What has to wait for the holder of a file gets a line in `WAITS`,
in both; both lists are empty today. Every picture of all browser tests, also what lies behind a touch: T-271.

**Seen from outside (2026-12-30-a, 07:16 UTC): your two places are in `release.yml`** (step 6), word for word as you wrote them. The third rehearsal proves them, its number will stand here. `tools/test/native-privacy-builds.test.ts` is still with you: bring it whenever you like.

**The permission `HIGH_SAMPLING_RATE_SENSORS` is not needed any more:** T-295 hears the pushes of the ground with a small module of our own, 25 times a second, and that is allowed without it ([COMPLIANCE, 5.3](../docs/COMPLIANCE.md#53-a-reason-for-every-permission)). Nobody has to bring the lines that were asked for here at 06:41 UTC.

Decisions, with their reason:
- The tool is split like `tools/simulate.ts`: the command stays where it is, its parts lie in `tools/native-privacy/`. One file would have 450 lines.
- A number in the rules has its reason next to it (`"targetSdk": { "value": 36, "reason": "…" }`), so that the sentence in the log can say why.
- `features` names what every upright game needs by itself (`faketouch`, `screen.portrait`: the system adds both). Everything else that is needed is a fault, so a new feature of a library is red, not only the eleven of `NOT_NEEDED`.
- Finding nothing is always a fault: no script, no library of 64 bit, no merged manifest, no privacy manifest. A check that reads the wrong place would be green for ever otherwise.
- 16 KB: beside the alignment of the parts, a library that lies in the package as it is has to begin at a multiple of 16384. That is how the store build keeps them, and Google Play looks at both.
- iPhone texts without a second list: the English text in `Info.plist` says which line of `en.json` it is, and the same line is demanded in both languages. So `LOCATION=off` (`locationNever`) is covered, too.
- Without the position: a function with a test (`--manifest=`) instead of a `grep` in the workflow, over every merged manifest that is found.
- `neverInside` stands once for both apps. Beside `__game` it names `sandbox.payments`, the key of the pretend shop: an app with `EXPO_PUBLIC_STORE=sandbox` must not reach a store either.
- The link is not in the rules but comes out of `brand.json`, because T-001 promises that a new name needs no other file.
- **The old check of the iPhone could not see most trackers.** It read the names of frameworks, but with Expo nearly every library is built into the program itself and has no framework of its own. Now the names of
  the classes in the machine code are read, too (`ios.forbiddenCode`), and with them the only door to the advertising number (`ASIdentifierManager`), which such libraries look up by name.
- Two more things that a store refuses and that cost one line each: the SDK with which the iPhone app was built (row "Uploads need Xcode 26" in `docs/DEPLOYMENT.md`), and the lowest iOS.
- **`apps/mobile/README.md` knows five apps, A to E,** because not one of them can do everything: the one from GitHub has no server, the debug build says nothing about warmth, the one with test controls pretends the steps. Each group of the sheet names
  its app. A cell says `–` as long as nobody has tried it, so today the whole sheet does, and so do the five ways themselves.
- Lines have names (`R3`), so that a task can say "R3 on the cheap phone". What T-005, T-023, T-025, T-029, T-040, T-041, T-043, T-048, T-051, T-066, T-069, T-096 and T-097 had left for a real phone stands there now, and T-005 is short.
- The menu for programmers of a debug build has *Gallery* now, beside *Real room* (`src/Root.tsx`): the page *Typing*, which T-005 wants to see on three phones, could not be reached on a phone at all.
- Gradle does not know that `EXPO_PUBLIC_…` belongs to its inputs (read in `BundleHermesCTask.kt`): a build after a change of such a variable packs the old program. Written on the page. GitHub always builds in an empty folder.
- The words for the way without a cable stand in `docs/DEPLOYMENT.md` 1.3, where the owner begins, and only a link to them in the README.
- **Package and link of both smoke scripts come out of `brand.json`,** too: they had the old name written out, and T-001 promises that a new name needs no other file.
- **The scripts demand the question for a grown-up, not only the link.** Only a picture was planned, and the first run showed what that is worth: green, and nobody had been asked. The words of an app cannot be read from outside on an iPhone, so its paper is: the
  question is a card with free edges (28 % paper on a phone, none at the sides), the welcome has 1 to 5 %, and each page of the family is paper up to the edge. So a page that opens **without** the question is red, too. The reader says a word instead of an exit code:
  in the first try it had done nothing at all, and the script took that for a yes.
- **"Nothing forbidden found" counts only after something was found that is always there** (`unread` in `tools/native-privacy/shared.mjs`): the bridge of React Native among the classes, `RCTLinkingManager` in the machine code, `getInitialURL` in the JavaScript, at
  least one permission. Otherwise the day on which an app is packed in a new way, or `aapt2` finds new words, would make the check blind and every build green. It came in after run 52688954238 had begun, so the next one is the first that tries it on the real apps.
- **Two ways, two invitations:** one into the open game (`useInvitations` hears it), one that starts the game (`startedWith`). Expo and React Native bring them along different ways. The first game has to be alive before it is closed for the second one, otherwise a
  crash would be healed by the link and the run would be green.
- **The log of the Android app warns that R8 may have broken four enums** (`does not implement io.github.expo.modules.v2.Enumerable`). Three belong to `expo-haptics`, and one of them, `HapticType`, carries every vibration of the game, whose faults the app keeps to itself. It is not
  broken: Expo's rule for R8 keeps the property of such an enum (`proguard-rules.pro` of `expo-modules-core`), its entries were there (otherwise the module would not count among the "4 installed"), and the runtime reads exactly these two. Whether a hand feels it: line H5 of the sheet.
- **Only the box of a toy follows the rules of the browser, not the whole app** (`experimental_LayoutConformance`, made by React Native for this, built into both systems, without a view of its own; it can be nested, so what lies on the face has the habits again). A box that hugs something that grows is rare,
  and toys are where it happens. A row that hugs a picture and a long text stands on every second page, and with the rules everywhere each new one would be a fault that only a phone shows. Libraries are made for the habits, too. Without the switch it cannot be done by styles: a face has to fill a
  toy that is taller than its word (two buttons beside each other), and every way to say so (`flexGrow`, `height: '100%'`, `minHeight: '100%'`) means "all the room" to Yoga. The name of the switch may change with a new React Native; the types say so then, and every native build looks at the question.
- **What makes no difference on a phone is a rule of the tool, never an exception in a list.** It lays each page out twice: first with the borders of the browser (1.5 points are one pixel there, and a name drawn by lot needed that half point), to see what moves; then with the true ones and with lines in whole pixels, as Android counts them, only to
  see what would be a dot. In one go the rounded lines of a long page add up to 17 points, and four screens were red for nothing. It reckons with the phone of `look -- phone` (2.625 pixels for a point); the half point for all others is a rule of `ui/text/shrink.ts`.
- **The tool knows what a torn word is in the same way as the app** (`isTorn`): large letters get smaller until no word is torn, never smaller than usual, and an address goes on behind its signs. The lane "friends" had found that it counted one line more there (T-271). With usual letters a torn word is a finding now; no screen has one.
- **The small round button is lower than 56 points now,** like its width long before. Only the room of the grown-ups and the workshop have any (48 is what Android asks for), and `complaints()` measures both sides in every picture.
- `tools/finger` (T-265, begun at 05:16 UTC) reads every word on the emulator. It is not used here: it belongs to the other account, is being built, and the iPhone would need a second way anyway.

**Seen from outside** (2026-12-30-a, 12:24 UTC): two lines for your sheets. H9 in `apps/mobile/README.md` (reading aloud): *Once more in flight mode: it still speaks* (the phone chooses the voice, and some need a network). Checklist 9.1: *not within 5 m of water, also of a fountain, a pool and a pond that is dry today* (T-296 adds steep edges there).

**Seen from outside** (2026-12-30-a, 13:26 UTC), a wish for `tools/native-privacy/android.mjs`, which has the code of the finished app in its hands already: refuse an app in which the text `ExpoAudioBasicMediaSession_` stands (`forbiddenCode` looks for names of classes, this one is a text in the code). Only the old `expo-audio` leaves it there, and with it every click of ours takes the buttons of the
headphones away from the podcast of the family (T-275). `opensSessions` in `tools/finger/headphones.ts` looks for it in the same way. Then no release leaves without the repair, also when nobody lets the finger play.

**Answer (T-099, 13:45 UTC): all three are in.** H9 asks for flight mode, and 9.1 of the checklist names the dry pond already. `forbiddenTexts` in `privacy-rules.json` refuses an Android app in which `ExpoAudioBasicMediaSession_` stands, in both workflows. In the library itself the text is only in `AudioUtilsKt`, so your repair takes it out. Tried with real packages of `aapt2`, with and without it. A native build from after 13:32 UTC is the first that looks for it in the real app.
