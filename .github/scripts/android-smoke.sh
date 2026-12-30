#!/usr/bin/env bash
# Installs the app on the running emulator, starts it, takes pictures, opens an invitation and fails when it stumbles, crashes, ends or asks no grown-up.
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
# the small memory of the log would have forgotten the start before the end
adb logcat -G 16M || true
adb logcat -c
adb shell monkey -p "$package" -c android.intent.category.LAUNCHER 1
# Another app of the emulator that hangs may lay its question over our pictures (in two of nine runs). Ours is found under it, too. `hide_error_dialogs` is
# no way out: Android reads it only when its screen changes, and then ends whoever hangs without asking. On this slow machine that could be the game.
sleep 25 && adb exec-out screencap -p > smoke/1-start.png
adb shell input tap 540 1400 && sleep 8 && adb exec-out screencap -p > smoke/2-after-tap.png
# the emulator draws 3D on the processor and translates every ARM instruction: give the first 3D picture a minute more
sleep 45 && adb exec-out screencap -p > smoke/3-later.png
# A link starts a game again that has ended, and a card that lies there already looks like the question. So both are looked at before the first link.
process() { adb shell pidof "$package" | tr -d '\r' || true; }
before=$(node tools/question-in-picture.mjs smoke/3-later.png || true)
first=$(process)
# An invitation into a family, as the camera of the phone opens it. Anybody can send one, so a question for a grown-up has to lie over the picture then.
# This machine needs its time for that, so it is waited for.
asked=yes
invitation() {
  local start=$SECONDS seen=
  adb shell am start -W -a android.intent.action.VIEW -d "'$scheme://join?code=BCDFGHJK'" "$package" | tee -a smoke/link.txt || true
  while [ $((SECONDS - start)) -lt "${PATIENCE:-180}" ]; do
    sleep 5
    adb exec-out screencap -p > "smoke/$1.png" || true
    seen=$(node tools/question-in-picture.mjs "smoke/$1.png" || true)
    case "$seen" in
      card) echo "--- $1: a grown-up was asked after $((SECONDS - start)) seconds" && return ;;
      squeezed) echo "--- $1: the question goes from the upper to the lower edge, without its words" && asked=badly && return ;;
    esac
  done
  # "page" would be the worst: a page of the family is open, and nobody was asked
  echo "--- $1: nobody was asked in $((SECONDS - start)) seconds, there is: ${seen:-no picture}"
  asked=no
}
invitation 4-invitation
same=$(process)
# the same with a game that is closed: another way through the app (startedWith in apps/mobile/src/nav/invite.ts)
adb shell am force-stop "$package"
invitation 5-invitation-starts-the-game
second=$(process)
adb logcat -d > smoke/logcat.txt
adb logcat -d -b crash > smoke/crash.txt
adb shell dumpsys activity top > smoke/views.txt || true
echo "--- where the 3D view is"
grep -iE "viro|vrt|texture|surface" smoke/views.txt | cut -c1-200 | head -40 || true
for game in $(printf '%s\n' $first $same $second | uniq); do
  echo "--- what the app said ($game)"
  # hundreds of lines about each class and each material would push out everything else
  grep -E " +$game +" smoke/logcat.txt | grep -vE "TrustedTime|ziparchive|nativeloader|VRTMaterialManager|AnimationManager|ViewManagerPropertyUpdater|jni_lib_merge" |
    cut -c1-260 | head -200 || true
done
echo "--- what the engine could not draw"
grep -iE "not registered yet|did you create it|could not (draw|make|download)|unable to (load|generate)|failed to (load|compile|link)|error loading|cannot update shader" smoke/logcat.txt | sed -E 's/^.{31}//' | cut -c1-220 | sort | uniq -c | sort -rn | head -40 || true
if [ -s smoke/crash.txt ] || grep -qE "ReactNativeJS.*(Error|Invariant|Stumble )" smoke/logcat.txt; then
  echo "--- the app crashed or logged an error"
  tail -150 smoke/crash.txt
  exit 1
fi
# a painted sky is not enough: the app hides a broken 3D engine kindly (apps/mobile/src/nav/Backdrop.tsx)
grep -q "Acquired sRGB framebuffer" smoke/logcat.txt || { echo "--- the 3D view got no surface"; exit 1; }
grep -q "Status: ok" smoke/link.txt || { echo "--- the app does not open its own links: scheme in apps/mobile/app.config.ts"; exit 1; }
{ [ -n "$first" ] && [ "$same" = "$first" ]; } || { echo "--- the app has ended before the first invitation or with it: process ${first:-none} before, ${same:-none} after"; exit 1; }
[ -n "$second" ] || { echo "--- the app is no longer running"; exit 1; }
[ "$before" = nothing ] || { echo "--- something that looks like the question was there before the first invitation (${before:-no picture}): smoke/3-later.png"; exit 1; }
[ "$asked" != badly ] || { echo "--- a button takes all the room there is and squeezes the question: Layout in apps/mobile/src/ui/controls/Toy.tsx"; exit 1; }
[ "$asked" = yes ] || { echo "--- an invitation came in and no grown-up was asked: useInvitations in apps/mobile/src/nav/Screens.tsx"; exit 1; }
