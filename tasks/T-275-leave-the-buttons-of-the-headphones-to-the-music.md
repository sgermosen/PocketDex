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
files: [apps/mobile/plugins/repair-sound.gradle (new), apps/mobile/plugins/repair-sound.ts (new), apps/mobile/app.config.ts, apps/mobile/README.md, tools/finger/command.ts]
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
2. **Close each session in the moment when it is made**: in `AudioUtilsKt.buildBasicMediaSession` of the finished archive, `release()` before it is given back. A session that is closed does not hear buttons, and closing it a second time does nothing. Only for the version that was looked at, like the repair of the 3D engine
3. The finger is red when one session with our name is left
4. One line in `apps/mobile/README.md` where the other repairs of libraries stand, and one on the sheet for real phones: podcast, headphones, *pause*

## Easy to get wrong
- Do not take away the permission to mix: the podcast has to go on while the game sounds
- The archive of the library lies in its own small Maven folder (`node_modules/expo-audio/local-maven-repo`), not in the place where the one of the 3D engine is

## Done when
- [ ] `dumpsys media_session` knows no session of the game while its music plays, and the music is still there
- [ ] The build stops with a clear sentence when `expo-audio` has another version
- [ ] `npm run check` is green

## Where it stands
Not begun. Needs T-099 to be finished, because both change `app.config.ts`, and a new native build to be seen.
