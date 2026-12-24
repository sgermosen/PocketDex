#!/bin/sh
# Rehearsal with the real containers and invented data: start staging, register a family, receive its mail, back up,
# restore, put the restored database in place. Works in a copy, so your own settings and data are safe.
#
#   docker build -f infra/docker/server.Dockerfile -t mirabrilla-server .
#   sh infra/test.sh
set -eu
source=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
step() { printf '\n--- %s\n' "$1"; }
compose() { docker compose --project-name mirabrilla-rehearsal --env-file staging.env -f compose.staging.yml "$@"; }
smoke() { node "$source/smoke.mjs" http://localhost:18080 "$@"; }

finish() {
  code=$?
  [ "$code" = 0 ] || compose logs --no-color --tail 60 server caddy backup || true
  compose --profile tools down --volumes --timeout 5 >/dev/null 2>&1 || true
  # the backups belong to the user of the backup container
  docker run --rm --user 0 --entrypoint rm --volume "$work:/work" mirabrilla-backup -rf /work/infra || true
  rmdir "$work" || true
  exit "$code"
}
trap finish EXIT

step 'Settings and secrets'
mkdir "$work/infra"
for part in setup.sh compose.base.yml compose.staging.yml staging.env.example caddy postgres backup; do cp -R "$source/$part" "$work/infra/"; done
cd "$work/infra"
sh setup.sh staging
sed -i.old "s/^HTTP_PORT=.*/HTTP_PORT=18080/; s/^HTTPS_PORT=.*/HTTPS_PORT=18443/; s/^MAIL_PORT=.*/MAIL_PORT=18025/" staging.env
sed -i.old "s|^SERVER_IMAGE=.*|SERVER_IMAGE=${SERVER_IMAGE:-mirabrilla-server}|" staging.env

step 'Start'
compose up --detach --no-build --wait
compose ps --format 'table {{.Service}}\t{{.Status}}'

step 'A family registers'
smoke --register --mail http://localhost:18025

step 'Backup and restore drill'
compose exec -T backup backup run
file=$(basename "$(ls backups/staging/*.dump.age | tail -n 1)")
sh "$source/backup/drill.sh" "backups/staging/$file" secrets/staging/backup_private_key

step 'The restored database takes over'
compose run --rm restore restore "$file" mirabrilla_restored
compose stop server
compose run --rm restore switch mirabrilla_restored
compose up --detach --no-build --wait server
smoke --register

step 'All well'
