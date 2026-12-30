#!/usr/bin/env bash
# Installs the app on the running emulator, starts it, takes pictures, opens an invitation and fails when it stumbles or crashes.
set -euo pipefail
mkdir -p smoke
apk=$(ls apps/mobile/android/app/build/outputs/apk/release/*.apk | head -1)
adb install -r "$apk"
package=$(node -p "require('./brand.json').android.package")
# the same name as `scheme` in apps/mobile/app.config.ts
scheme=$(node -p "require('./brand.json').game.toLowerCase().replace(/[^a-z0-9]+/g, '')")
echo "--- graphics of the emulator"
adb shell getprop | grep -iE "egl|angle|vulkan" || true
adb shell ls /vendor/lib64/egl /system/lib64/egl 2>/dev/null | head -20 || true
adb shell dumpsys SurfaceFlinger | grep -iE "^GLES:|gl_colorspace" | cut -c1-900 | head -6 || true
if [ -n "${APP_DRIVER:-}" ]; then
  adb shell settings put global angle_gl_driver_selection_pkgs "$package"
  adb shell settings put global angle_gl_driver_selection_values "$APP_DRIVER"
fi
# another app of the emulator that hangs would put its question over our picture
adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb shell monkey -p "$package" -c android.intent.category.LAUNCHER 1
sleep 25 && adb exec-out screencap -p > smoke/1-start.png
adb shell input tap 540 1400 && sleep 8 && adb exec-out screencap -p > smoke/2-after-tap.png
# the emulator draws 3D on the processor and translates every ARM instruction: give the first 3D picture a minute more
sleep 45 && adb exec-out screencap -p > smoke/3-later.png
# an invitation into a family, as the camera of the phone opens it. A question for a grown-up has to lie over the picture then
adb shell am start -W -a android.intent.action.VIEW -d "'$scheme://join?code=BCDFGHJK'" "$package" | tee smoke/link.txt || true
sleep 8 && adb exec-out screencap -p > smoke/4-invitation.png
pid=$(adb shell pidof "$package" | tr -d '\r' || true)
adb logcat -d > smoke/logcat.txt
adb logcat -d -b crash > smoke/crash.txt
adb shell dumpsys activity top > smoke/views.txt || true
echo "--- where the 3D view is"
grep -iE "viro|vrt|texture|surface" smoke/views.txt | cut -c1-200 | head -40 || true
echo "--- what the app said"
if [ -n "$pid" ]; then grep -E " +$pid +" smoke/logcat.txt | grep -vE "TrustedTime|ziparchive|nativeloader" | cut -c1-260 | head -260 || true; fi
echo "--- what the engine could not draw"
grep -iE "not registered yet|did you create it|could not (draw|make|download)|unable to (load|generate)|failed to (load|compile|link)|error loading|cannot update shader" smoke/logcat.txt | sed -E 's/^.{31}//' | cut -c1-220 | sort | uniq -c | sort -rn | head -40 || true
if [ -s smoke/crash.txt ] || grep -qE "ReactNativeJS.*(Error|Invariant|Stumble )" smoke/logcat.txt; then
  echo "--- the app crashed or logged an error"
  tail -150 smoke/crash.txt
  exit 1
fi
adb shell pidof "$package" || { echo "--- the app is no longer running"; exit 1; }
# a painted sky is not enough: the app hides a broken 3D engine kindly (apps/mobile/src/nav/Backdrop.tsx)
grep -q "Acquired sRGB framebuffer" smoke/logcat.txt || { echo "--- the 3D view got no surface"; exit 1; }
grep -q "Status: ok" smoke/link.txt || { echo "--- the app does not open its own links: scheme in apps/mobile/app.config.ts"; exit 1; }
