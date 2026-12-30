---
id: T-224
title: See every scene and every screen in the real iPhone app, on a machine of GitHub
phase: 2
tier: opus
size: M
area: tools
status: open
needs: [T-261]
files: [.github/workflows/native.yml, .github/scripts/ios-parade.sh (new), .github/scripts/pictures-to-log.py]
verify: bash -n .github/scripts/ios-parade.sh
parts: []
---

## Goal
[T-261](T-261-see-every-scene-in-the-real-android-app.md) shows every scene in the real Android app. The iPhone has another engine underneath (Metal and Objective-C), and it was the one with the grey sheets. Nobody in this project has a phone at hand while it is
built, so what a simulator shows is the first look that anybody gets.

## How it works
- The app for the simulator is a folder. `main.jsbundle` in it is exchanged for one with `EXPO_PUBLIC_HARNESS=1` and `EXPO_PUBLIC_PARADE`, then the app is signed again without a name (`codesign --force --sign -`). That takes one minute, a second build with Xcode a quarter of an hour
- The app shows itself with `apps/mobile/src/debug/parade.ts` of T-261 and says `PARADE photo <name>` in the log. `log stream` with the subsystem `com.facebook.react.log` hears it
- It runs in `native.yml` behind the first start, which stays as it is: a store build must start without any of this

## Steps
1. `ios-parade.sh`: bundle (`npx expo export:embed --platform ios --dev false --reset-cache`), compile it with the Hermes compiler of the app, exchange, sign, install, start, take pictures, tell what the engine complained about.
2. A step in `native.yml` behind "Start it once", also when that one was red.
3. `pictures-to-log.py` prints the pictures of the parade too.
4. Look at each picture beside the one of the browser and the one of Android. What is different becomes a task or a line in the task of its owner.

## Easy to get wrong
- The simulator draws on the processor: a scene takes up to a minute. The script waits for the word in the log, not for a number of seconds, and has an end for the whole parade
- A warning reaches `log stream` always, an ordinary line only with `--level debug`
- The parade must never be red because a picture is ugly. It is red when the app has stopped before its end

## Done when
- [ ] A run with `[native]` brings pictures of all kinds of scenes from the iPhone simulator
- [ ] Every picture was compared, and every difference is written down

## Where it stands
Waits for `apps/mobile/src/debug/parade.ts` of T-261. The script can be written before.
