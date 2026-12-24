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
adb logcat -d -b crash > smoke/crash.txt
echo "--- what the app said"
grep -E "ReactNativeJS|ReactNative|Viro|SoLoader|Expo" smoke/logcat.txt | tail -60 || true
if [ -s smoke/crash.txt ] || grep -qE "ReactNativeJS.*(Error|Invariant)" smoke/logcat.txt; then
  echo "--- the app crashed or logged an error"
  tail -150 smoke/crash.txt
  exit 1
fi
adb shell pidof "$package"
