#!/bin/sh
# Start command of the server image.
#   game start          the server (default)
#   game <command>      a command of the server's own tool, for example: game keys, game migrate
#
# Every file in /run/secrets becomes a setting with the same name in capitals: /run/secrets/data_keys is DATA_KEYS.
# So secrets do not show up in compose files, in `docker inspect` or in the shell history. Empty files are skipped.
set -eu

for file in /run/secrets/*; do
  [ -s "$file" ] || continue
  name=$(basename "$file" | tr 'a-z' 'A-Z')
  export "$name=$(cat "$file")"
done

if [ "${1:-start}" = start ]; then
  exec node /app/apps/server/dist/main.js
fi
exec node /app/apps/server/dist/cli.js "$@"
