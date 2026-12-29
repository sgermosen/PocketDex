#!/usr/bin/env bash
# Installs the app on a simulator, starts it, takes pictures and fails when it is no longer running.
set -euo pipefail
mkdir -p smoke
app=$(find apps/mobile/ios/build/Build/Products -maxdepth 2 -name '*.app' | head -1)
bundle=$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$app/Info.plist")
device=$(xcrun simctl list devices available | grep -E 'iPhone' | tail -1 | grep -oE '[0-9A-F-]{36}')
xcrun simctl boot "$device" && xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$app"
xcrun simctl launch --console-pty "$device" "$bundle" > smoke/console.txt 2>&1 &
sleep 30 && xcrun simctl io "$device" screenshot smoke/1-start.png
echo "--- what the app said"
tail -120 smoke/console.txt | cut -c1-400
name=$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$app/Info.plist")
# no report is the good case
find ~/Library/Logs/DiagnosticReports -name "$name*.ips" -exec cp {} smoke/ \; 2>/dev/null || true
report=$(ls -t smoke/*.ips 2>/dev/null | head -1 || true)
if [ -n "$report" ]; then
  echo "--- the app crashed: $report"
  head -c 12000 "$report"
fi
xcrun simctl spawn "$device" launchctl list | grep "$bundle" || { echo "--- the app is no longer running"; exit 1; }
