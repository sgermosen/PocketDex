---
id: T-275
title: Leave the buttons of the headphones to the music of the family
phase: 2
tier: sonnet
size: S
area: app
status: done
needs: [T-099]
files: [apps/mobile/plugins/repair-sound.gradle (new), apps/mobile/plugins/repair-sound.ts (new), apps/mobile/app.config.ts, apps/mobile/README.md, tools/finger/command.ts, tools/finger/headphones.ts (new), tools/test/headphones.test.ts (new), apps/mobile/test/plugins/repair-sound.test.ts (new)]
verify: npm run typecheck && npx vitest run --project mobile plugins && npm run look -- finger
parts: []
---

## Goal
Papa listens to a podcast while he walks with the children. He presses *pause* on his headphones, and the podcast stops. Today, on Android, that touch can go to one of our little sounds instead: `expo-audio` opens a media session for every single player (`buildBasicMediaSession` in `AudioUtils.kt`), and Android
gives the button to the app that has made a sound last. That is nearly always the game, because every button of it clicks. When the game lies in the background, *play* can even start its music there: `playWithAudioFocus` in `AudioModule.kt` does not ask where the app is.
Seen in the code of `expo-audio` 58.0.12 on 30 December 2026, and a few hours later in the log of an emulator on which a finger played the attic (T-265, seventh try): the part of Android that talks to Bluetooth headphones (`MediaControlProfile`) wrote 191 times that the state of its current player has changed, for the first time
seven seconds after the phone had begun to sound. It does not say whose player it is. Nothing else on that phone plays anything, so it should be ours; step 1 asks for the name. iPhones are not affected: there only a player that was made *active for the lock screen* listens to these buttons, and we never do that.

## Read first
- `apps/mobile/src/services/phone/audio.ts` and `services/shared/mixer.ts`: up to 14 players for effects, two or four for music, one for every loop. We wish to play along with everybody else (`mixWithOthers`)
- `apps/mobile/plugins/repair-engine.gradle` and `repair-engine.ts`: how one class of a finished archive is changed while the app is built, and why it only does so for one version
- `node_modules/expo-audio/android/src/main/java/expo/modules/audio/`: `AudioPlayer.kt` (field `mediaSession`), `AudioUtils.kt`, `AudioModule.kt` (`playWithAudioFocus`)

## Steps
1. **See it first.** On an emulator, after the first sound of the game: `adb shell dumpsys media_session` names our package in the list of sessions. `tools/finger/command.ts` can ask for that at the end of its play and print the number
2. **Never make a session**: `AudioUtilsKt.buildBasicMediaSession` of the finished archive gives back none, and whoever closes one accepts that. Only for the version that was looked at, like the repair of the 3D engine. (First this step wanted to close each session at once. That takes *play* away from a podcast that is paused: see *Where it stands*)
3. The finger is red when one session with our name is left
4. One line in `apps/mobile/README.md` where the other repairs of libraries stand, and one on the sheet for real phones: podcast, headphones, *pause*

## Easy to get wrong
- Do not take away the permission to mix: the podcast has to go on while the game sounds
- The archive of the library lies in its own small Maven folder (`node_modules/expo-audio/local-maven-repo`), not in the place where the one of the 3D engine is

## Done when
- [x] `dumpsys media_session` knows no session of the game while its music plays, and the music is still there
- [x] The build stops with a clear sentence when `expo-audio` has another version
- [x] `npm run check` is green

## Where it stands
**Built, attacked and proven without a phone (30 December 2026, 13:25 UTC). Missing: the next native build of Android, and one look of the finger at it.** The task stays taken until then.

**What works**
- `plugins/repair-sound.ts` writes one line into the Gradle project and stops when `expo-audio` is not 58.0.12: *"expo-audio 58.0.13 is new here: does it still need plugins/repair-sound.ts?"*
- `plugins/repair-sound.gradle` takes the archive out of the Maven folder inside of the package, changes 13 places in six classes, writes the folder anew to `android/repaired/expo-audio` (with true check sums) and points every project of the build there. It stops when it does not find exactly these places, when there is not exactly one archive, and when no
  project looks for the library in its own folder any more (for example because somebody builds it from its source)
- The finger looks into the app before it judges (`opensSessions`: a text that only the old library leaves in the code) and asks the phone once a minute and at its end: how many sessions have our name, how many have begun in the log of Android (one that is closed at once counts, too), and how many sounds of ours can be heard. Red is one session, an app
  without the repair, a phone that never listed its sessions, and a game that nobody has heard, because then the zero proves nothing
- `apps/mobile/README.md`: line H13 of the sheet for real phones, and where to look when it is wrong

**Why not closed at once, as this page wanted it first:** Android looks for the owner of the buttons in the moment in which a session is made (`MediaSessionStack.addSession`), and that is us, because we made the last sound. Then it forgets every app that is paused (`cleanUpAudioPlaybackUids`), and when our session is closed the buttons belong to nobody (`removeSession`). So
the podcast that Papa has paused could not be started again.

**Looked at by 2026-12-30-a: the decision is right, and the build takes the repaired copy and nothing else.**
- *The decision, with the code of Android 15 itself* (`MediaSessionStack` and `MediaSessionRecord` out of the archive for tests, run on a computer; only the sounds were pretended). A podcast is paused, then the game clicks. With a session for each player the buttons belong to the game, with one that is closed at once to nobody, without one to the podcast, also while both sound
- *The graph of Gradle 9.4.1*, with the `build.gradle` of a fresh `expo prebuild` (without its lines for the Android plugin, which Google's Maven would have to give) and the real list of libraries from `expo-modules-autolinking`: (Kotlin's part of Expo's settings plugin could not be fetched here, so the few lines of `SettingsManager.kt` about these folders were written down in Groovy) every project gets the repaired copy, also one that names the folder of the library once more by itself, and also when the caches knew the original.
  An archive that was cut off is written anew, and two builds at the same time are both right
- *Libraries as they could come*, made for this: the method twice, the method with another name, a second place that makes a session, two archives. Each one stops the build with a sentence that names the script
- *R8 8.9.35 and D8* translate the repaired archive (without media3, React and Expo at hand, so it knew less than in the real build). In the smaller app a player that goes away closes its session through `closeSession`, which asks whether there is one. The text `ExpoAudioBasicMediaSession_` is in the code of the old library and gone in the new one, in both
- *What `release()` of media3 1.9.1 does to a player that goes on playing* (`MediaSessionImpl.java` 309): it takes its listener off and closes the session. It neither stops nor releases the player, and a second time does nothing. We do not need it any more: without a session nobody but us holds the player
- *Other doors:* no other library of ours makes a session, listens to `MEDIA_BUTTON` or asks for the focus (looked for in all sources and in the classes of all archives in `node_modules`), and the manifest of media3's sessions is empty. The service of `expo-audio` is not in our manifest (`enableBackgroundPlayback: false`), so not even the lock screen could bring a session back. No sound asks for the focus either, because `mixWithOthers` stands for none; a test holds on to that now. React Native only tells JavaScript about such keys
  and passes them on. An app with sound and without a session is what every game is: Android shows no card for it, and the volume keys turn the music up and down as before
- *iPhones* (`node_modules/expo-audio/ios`): only `MediaController.swift` 76 to 97 listens to the buttons, and only for a player that `setActiveForLockScreen` hands over (`AudioPlayer.swift` 174 to 183, `AudioPlaylist.swift` 260 to 269). A player that is made or plays never goes there. And our sounds have the category *ambient* (`AudioModule.swift` 877), which never becomes what is
  *now playing*
- **Changed:** the script also counts who else makes a session (two places for the lock screen, a third one stops the build: before, it would have gone through in silence). It writes each file in one move, so no other build ever reads half an archive. The finger says in plain words whether the app is too old or somebody new opens sessions, no longer takes the silence of a
  busy phone for a zero, stops asking when the phone has ended, and `log.txt` keeps the lines of `MediaSessionStack`. Its tests read what the code of Android 15 has written

**(14:00 UTC, the lead)** Point 1 is true: the log of *Build* in run 52759565744 (code of 13:26 UTC, green) says *"expo-audio: no player opens a media session, the buttons of the headphones stay with the music of the family"*. The fifteenth try of the finger plays with that app (sent 14:10 UTC, two hours): point 3. Since 13:32 UTC `tools/native-privacy/android.mjs` refuses an app without the repair
(`forbiddenTexts`, T-099), so the wish at the end of this page has come true, and the next native build is the first that is measured by it: point 2.

**What the lead has to look at in the next native build**
1. In the log of *Build*: *"expo-audio: no player opens a media session, the buttons of the headphones stay with the music of the family"*. If it stops there instead, its sentence says why
2. In the finished app, a second later and without a phone: `unzip -p app-release.apk 'classes*.dex' | grep -ac ExpoAudioBasicMediaSession_` says 0
3. `npm run look -- finger`: *"the phone knows 0 media sessions of ours, and up to N sounds at one time"*. With an older app this one line is red and says *"This app was built without plugins/repair-sound.gradle"*. In `log.txt` of its pictures stands no `NullPointerException` or `VerifyError` with `expo.modules.audio`
4. Then the first box, and with a green `npm run check` the last one. Only a real phone with real headphones shows the rest (H13)

**Would be good, but lies in files of T-099:** the same text in `tools/native-privacy/android.mjs`, so that no release leaves without the repair even if nobody lets the finger play. It has the code of the app in its hands already.

**(15:45 UTC, the lead) Seen in the real Android app; this task is done.** The fifteenth try of the finger (run 52767000701, app of 13:26 UTC): *"the phone knows 0 media sessions of ours, and up to 5 sounds at one time"*, and not one line of `expo.modules.audio` in the log, so no `NullPointerException` and no `VerifyError`. The last box: *Types, lint, tests, content* of 15:22 UTC on GitHub has
our last change and is red in three places only, all of them unfinished work of others (`packages/creature-factory`: T-233; `apps/server/test/jobs.test.ts`: T-106). Real headphones: line H13 of the sheet.
