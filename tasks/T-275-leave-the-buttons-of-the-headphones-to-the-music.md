---
id: T-275
title: Leave the buttons of the headphones to the music of the family
phase: 2
tier: sonnet
size: S
area: app
status: taken
since: 2026-12-30 12:53
by: 2026-12-30-a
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
- [ ] `dumpsys media_session` knows no session of the game while its music plays, and the music is still there
- [x] The build stops with a clear sentence when `expo-audio` has another version
- [ ] `npm run check` is green

## Where it stands
**Built and proven without a phone (30 December 2026, 13:05 UTC). Missing: the next native build of Android, and one look of the finger at it.**

**What works**
- `plugins/repair-sound.ts` writes one line into the Gradle project and stops when `expo-audio` is not 58.0.12: *"expo-audio 58.0.13 is new here: does it still need plugins/repair-sound.ts?"* (seen in a real `expo prebuild`, in a copy of the folder)
- `plugins/repair-sound.gradle` takes the archive out of the Maven folder inside of the package, changes 13 places in six classes, writes the folder anew to `android/repaired/expo-audio` (with true check sums) and points every project of the build there. It stops when it does not find exactly these places, when there is not exactly one archive, and when no
  project looks for the library in its own folder any more (for example because somebody builds it from its source)
- **Proven on the real archive** with Gradle 9.4.1, the version of the app, and 8.14.3: a small project that links the folder exactly as the settings plugin of Expo does (`SettingsManager.kt`, `linkLocalMavenRepository`) gets the repaired copy. A second run writes nothing. `javap` shows only the wanted changes. The verifier of Java accepts all six changed classes: it refuses the same 10 of
  375 with and without the repair, and none of these is changed (they fail because Android, media3 and React were empty stand-ins; Google's Maven cannot be reached from here). The changed methods were run: a new player gets no session, closing none does nothing, closing a real one still closes it
- The finger asks the phone once a minute and at its end (`tools/finger/headphones.ts`): how many sessions have our name, how many have begun in the log of Android (one that is closed at once counts, too), and how many sounds of ours can be heard. One session is red. A game that nobody has heard is red as well, because then the zero proves nothing
- `apps/mobile/README.md`: line H13 of the sheet for real phones, and where to look when it is wrong

**Why not closed at once, as this page wanted it first:** Android looks for the owner of the buttons in the moment in which a session is made (`MediaSessionStack.addSession`), and that is us, because we made the last sound. Then it forgets every app that is paused (`cleanUpAudioPlaybackUids`), and when our session is closed the buttons belong to nobody (`removeSession`). So
the podcast that Papa has paused could not be started again. Read in the source of Android 14 and 15.

**What else in `expo-audio` uses the session, and why none is safe there**
- `AudioPlayer.kt` 69 and 261, `AudioPlaylist.kt` 46 and 252: kept when a player is made, closed when it goes. Both accept that there is none. Playing, pausing, volume, speed and loop go to the player itself and never through the session
- `AudioPlayer.kt` 204, `AudioPlaylist.kt` 200 (`assignBasicMediaSession`): only when a player gives the lock screen back
- `AudioControlsService.kt` 449 to 653 (`setActiveForLockScreen`): makes a session of its own and closes the one before. That still works, and we never call it; a test looks that nobody in `src` does
- The music, its volume and its pause when the app goes away: `mixer.pause()` at `background` in `services/phone/audio.ts`, and `OnActivityEntersBackground` in `AudioModule.kt`. Neither knows the session. What is gone is only `requestPlay` from outside, the way in which *play* could start our music in the background

**The very next step**
1. Send a native build. Its log has to say *"expo-audio: no player opens a media session, the buttons of the headphones stay with the music of the family"*
2. `npm run look -- finger`. The line to look for: *"the phone knows 0 media sessions of ours, and up to N sounds at one time"*. **Until that build is there the finger is red in this one line**, because it plays with the last finished app: that is step 1 of this page, and it says how many there are today. T-265 should know that
3. Then the first box and, with `npm run check`, the last one. This check was not run as a whole here: types, Biome and the tests of both parts are green

**For the second pair of eyes:** the code that nobody has run on a phone is `ear()` in `headphones.ts` (tried with a pretended `adb`) and the repaired archive under R8, which makes the app smaller. If a sound were missing there, the log would say `NullPointerException` or `VerifyError` with `expo.modules.audio`.
