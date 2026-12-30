#!/usr/bin/env bash
# Installs the app on a simulator, starts it, takes pictures, opens an invitation and fails when it stumbles, crashes, stays at its opening, is no longer
# running or asks no grown-up.
set -euo pipefail
mkdir -p smoke
app=$(find apps/mobile/ios/build/Build/Products -maxdepth 2 -name '*.app' | head -1)
bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
# the same name as `scheme` in apps/mobile/app.config.ts
scheme=$(node -p "require('./brand.json').game.toLowerCase().replace(/[^a-z0-9]+/g, '')")
device=$(xcrun simctl list devices available | grep -E 'iPhone' | tail -1 | grep -oE '[0-9A-F-]{36}')
xcrun simctl boot "$device" && xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$app"
picture() { xcrun simctl io "$device" screenshot "smoke/$1.png"; }
# the number of its process, nothing when there is none
process() { xcrun simctl spawn "$device" launchctl list | awk -v app="UIKitApplication:$bundle[" 'index($3, app) == 1 && $1 != "-" { print $1 }' || true; }
# the opening is one small drawing on one colour and weighs a quarter of this, the first page with its 3D picture several times as much
is_a_page() { [ "$(stat -f %z "smoke/$1.png")" -gt 800000 ]; }
xcrun simctl launch --console-pty "$device" "$bundle" > smoke/console.txt 2>&1 &
sleep 20 && picture 1-start
# a simulator draws 3D on the processor: the first picture takes a minute or two, and the opening waits for it
for _ in $(seq 24); do
  sleep 20 && picture 2-first-page
  if is_a_page 2-first-page; then break; fi
done
sleep 60 && picture 3-later
# A link starts a game again that has ended, and a card that lies there already looks like the question. So both are looked at before the first link.
before=$(node tools/question-in-picture.mjs smoke/3-later.png || true)
first=$(process)
# An invitation into a family, as the camera of the phone opens it. Anybody can send one, so a question for a grown-up has to lie over the picture then.
# The simulator needs up to two minutes for one 3D picture and shows nothing new before that, so it is waited for. The first line answers its own question
# whether the link may open the app, as the tools of Expo do it.
xcrun simctl spawn "$device" defaults write com.apple.launchservices.schemeapproval "com.apple.CoreSimulator.CoreSimulatorBridge-->$scheme" "$bundle" || true
opened=yes
asked=yes
invitation() {
  local start=$SECONDS seen=
  xcrun simctl openurl "$device" "$scheme://join?code=BCDFGHJK" || opened=no
  while [ $((SECONDS - start)) -lt "${PATIENCE:-600}" ]; do
    sleep 10
    picture "$1" || true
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
# the same with a game that is closed: another way through the system and the app (startedWith in apps/mobile/src/nav/invite.ts)
xcrun simctl terminate "$device" "$bundle" || true
invitation 5-invitation-starts-the-game
second=$(process)
echo "--- what the app said"
tail -120 smoke/console.txt | cut -c1-400
xcrun simctl spawn "$device" log show --last 40m --style compact --predicate 'subsystem == "com.facebook.react.log"' > smoke/game.txt 2>&1 || true
cut -c1-400 smoke/game.txt | tail -120
name=$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$app/Info.plist")
# no report about this app is the good case
find ~/Library/Logs/DiagnosticReports -name "$name*.ips" -newer "$app/Info.plist" -exec cp {} smoke/ \; 2>/dev/null || true
report=$(ls -t smoke/*.ips 2>/dev/null | head -1 || true)
if [ -n "$report" ]; then
  echo "--- the app crashed: $report"
  head -c 12000 "$report"
  exit 1
fi
# the page "I tripped" is a kind one, so the app still runs (apps/mobile/src/nav/stumbles.ts)
if grep "Stumble " smoke/game.txt smoke/console.txt; then echo "--- the app shows the page \"I tripped\", or no 3D picture"; exit 1; fi
# such a glow or shadow is a grey sheet for ever (apps/mobile/src/stage/look/heard.ts)
if grep -q "Unknown Material Name" smoke/game.txt smoke/console.txt; then echo "--- a view asked for a material that the engine did not know yet"; exit 1; fi
is_a_page 3-later || { echo "--- the app never got further than its opening"; exit 1; }
[ "$opened" = yes ] || { echo "--- the app does not open its own links: scheme in apps/mobile/app.config.ts"; exit 1; }
{ [ -n "$first" ] && [ "$same" = "$first" ]; } || { echo "--- the app has ended before the first invitation or with it: process ${first:-none} before, ${same:-none} after"; exit 1; }
[ -n "$second" ] || { echo "--- the app is no longer running"; exit 1; }
[ "$before" = nothing ] || { echo "--- something that looks like the question was there before the first invitation (${before:-no picture}): smoke/3-later.png"; exit 1; }
[ "$asked" != badly ] || { echo "--- a button takes all the room there is and squeezes the question: Layout in apps/mobile/src/ui/controls/Toy.tsx"; exit 1; }
[ "$asked" = yes ] || { echo "--- an invitation came in and no grown-up was asked: useInvitations in apps/mobile/src/nav/Screens.tsx"; exit 1; }
