#!/bin/sh
# Docker Compose with the right files for one stage. Everything after the stage goes to `docker compose`:
#
#   sh infra/stack.sh staging up -d --wait
#   sh infra/stack.sh production logs -f server-1
#   sh infra/stack.sh production exec server-1 game help
set -eu
stage=${1:-}
case $stage in
  staging | production) shift ;;
  *) echo 'Use: sh infra/stack.sh staging|production COMMAND, for example: sh infra/stack.sh staging ps' >&2; exit 2 ;;
esac
cd "$(dirname "$0")"
[ -f "$stage.env" ] || { echo "There is no infra/$stage.env yet. First: sh infra/setup.sh $stage" >&2; exit 1; }
# who we are; a name that stands in both files belongs to the settings of the stage, because the last file wins
settings="--env-file $stage.env"
[ ! -f operator.env ] || settings="--env-file operator.env $settings"
files="-f compose.$stage.yml"
grep -q '^DB_HOST=.' "$stage.env" && files="$files -f compose.managed-db.yml"
# shellcheck disable=SC2086 # several words on purpose
exec docker compose $settings $files "$@"
