#!/usr/bin/env bash
# Installs the app on the running emulator, starts it, takes pictures and fails when it crashes.
set -euo pipefail
mkdir -p smoke
apk=$(ls apps/mobile/android/app/build/outputs/apk/release/*.apk | head -1)
adb install -r "$apk"
package=$(adb shell pm list packages -3 | tr -d '\r' | sed 's/package://' | grep -i mirabrilla | head -1)
adb logcat -c
adb shell monkey -p "$package" -c android.intent.category.LAUNCHER 1
sleep 25 && adb exec-out screencap -p > smoke/1-start.png
adb shell input tap 540 1400 && sleep 8 && adb exec-out screencap -p > smoke/2-after-tap.png
adb logcat -d > smoke/logcat.txt
if grep -E "FATAL EXCEPTION|Fatal signal|ReactNativeJS.*(Error|Invariant)" smoke/logcat.txt; then
  echo "The app crashed or logged an error" && exit 1
fi
adb shell pidof "$package"
