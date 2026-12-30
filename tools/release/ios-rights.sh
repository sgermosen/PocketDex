#!/bin/sh
# What an iPhone app may ask of the system stands in its signature. An archive that was made without one has forgotten it, and the store would
# take the app all the same: our server then believes no phone. Needs macOS.
#
#   sh tools/release/ios-rights.sh give Mirabrilla.app Mirabrilla.entitlements     signs with nobody's name, so that the export finds them
#   sh tools/release/ios-rights.sh check Mirabrilla.app Mirabrilla.entitlements    are all of them in the finished app?
set -eu
doing=${1:-} app=${2:-} asked=${3:-}
[ -d "$app" ] && [ -f "$asked" ] || { echo '::error::Needs give or check, a folder .app and a file .entitlements' >&2; exit 2; }

case $doing in
  give)
    # from the inside out: a program is only signed when everything in it is
    for part in "$app"/Frameworks/*.framework "$app"/Frameworks/*.dylib; do
      [ ! -e "$part" ] || codesign --force --sign - "$part"
    done
    codesign --force --sign - --entitlements "$asked" "$app"
    ;;
  check)
    wanted=$(plutil -convert json -o - "$asked")
    found=$(mktemp)
    codesign -d --entitlements - --xml "$app" >"$found"
    has='{}'
    [ ! -s "$found" ] || has=$(plutil -convert json -o - "$found")
    rm -f "$found"
    lost=$(jq --null-input --raw-output --argjson wanted "$wanted" --argjson has "$has" \
      '$wanted | to_entries | map(select($has[.key] != .value) | .key) | join(", ")')
    [ -z "$lost" ] || { echo "::error::The signature of the finished app does not contain $lost. It may not leave like this" >&2; exit 1; }
    echo "The finished app may ask for: $(echo "$wanted" | jq --raw-output 'keys | join(", ")')"
    ;;
  *) echo "::error::I do not know \"$doing\"" >&2; exit 2 ;;
esac
