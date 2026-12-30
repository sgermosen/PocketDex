#!/usr/bin/env bash
# How large a finished package is, for the summary of the run. Above the limit the run is red: docs/ARCHITECTURE.md, 9.
#   package-size.sh Android path/to/app.apk
set -euo pipefail
LIMIT_MB=120
bytes=$(wc -c < "$2" | tr -d ' ')
# rounded up, so that nothing slips through below the comma
mb=$(( (bytes + 999999) / 1000000 ))
line="$1: $mb MB of $LIMIT_MB MB"
echo "$line"
[ -z "${GITHUB_STEP_SUMMARY:-}" ] || echo "- $line" >> "$GITHUB_STEP_SUMMARY"
[ "$mb" -le "$LIMIT_MB" ] || { echo "::error::The package for $1 has $mb MB, and $LIMIT_MB MB is the most: what is new in it can come as a pack"; exit 1; }
