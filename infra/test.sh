#!/bin/sh
# Rehearsal with the real containers and invented data: start staging, register a family, receive its mail, back up,
# restore, put the restored database in place. Then the same for production: infra/test-production.sh.
# Works in a copy, so your own settings and data are safe.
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
for part in setup.sh compose.base.yml compose.maps.yml compose.staging.yml staging.env.example caddy postgres backup; do cp -R "$source/$part" "$work/infra/"; done
cd "$work/infra"
sh setup.sh staging
sed -i.old "s/^HTTP_PORT=.*/HTTP_PORT=18080/; s/^HTTPS_PORT=.*/HTTPS_PORT=18443/; s/^MAIL_PORT=.*/MAIL_PORT=18025/" staging.env
sed -i.old "s|^SERVER_IMAGE=.*|SERVER_IMAGE=${SERVER_IMAGE:-mirabrilla-server}|" staging.env

step 'Start'
compose up --detach --no-build --wait
compose ps --format 'table {{.Service}}\t{{.Status}}'

step 'Two families register'
smoke --register --mail http://localhost:18025
smoke --register

step 'Backup and restore drill'
compose exec -T backup backup run
file=$(basename "$(ls backups/staging/*.dump.age | tail -n 1)")
sh "$source/backup/drill.sh" "backups/staging/$file" secrets/staging/backup_private_key

step 'After the backup one family leaves, and a stranger is locked out of the other one. The restored database takes over'
sql() { compose exec -T db psql --username=postgres --dbname="$1" --quiet --tuples-only --no-align --command="$2"; }
sql mirabrilla "SET game.erase = 'on'; DELETE FROM families WHERE created_at = (SELECT min(created_at) FROM families)"
# what the console does with the reason "Somebody else got into the account": apps/server/src/services/pauses.ts
sql mirabrilla "UPDATE players SET suspended = TRUE, paused_at = 1, paused_why = 'takenOver', paused_with_family = TRUE;
  UPDATE accounts SET password_hash = ''; DELETE FROM sessions"
compose run --rm restore restore "$file" mirabrilla_restored
compose stop server
# now the front door has something to write about, and none of it may lead to a family
curl --silent --parallel --output /dev/null --output /dev/null \
  'http://localhost:18080/v1/friends?of=parent%40example.com' 'http://localhost:18080/v1/atlas/12/2200/1343' || true
compose logs --no-color caddy >front-door.log
grep -q '"uri":"/v1/atlas/"' front-door.log || { echo 'The front door has not written about its trouble' >&2; exit 1; }
if grep -E 'parent%40|2200/1343' front-door.log; then echo 'The front door writes down what somebody asks for' >&2; exit 1; fi
# the command of infra/README.md for a backup from before the last version. Here nothing is missing
compose run --rm --no-deps -e DATABASE_URL=postgres://mirabrilla@db:5432/mirabrilla_restored server migrate
if compose run --rm -e PGDATABASE=postgres restore forget mirabrilla_restored yes; then
  echo 'It has asked a database without families, and believes that everybody has left' >&2
  exit 1
fi
compose run --rm restore forget mirabrilla_restored | tee counted.txt
compose run --rm restore forget mirabrilla_restored yes | tee done.txt
[ "$(head -n 4 counted.txt)" = "$(head -n 4 done.txt)" ] || { echo 'It counts something else than it does' >&2; exit 1; }
sql mirabrilla_restored "UPDATE jobs SET next_run = 0 WHERE name = 'deletions'"
doors="SELECT count(*) FILTER (WHERE p.suspended AND p.paused_why = 'takenOver' AND a.password_hash = ''),
  (SELECT count(*) FROM sessions s WHERE s.player_id IN (SELECT id FROM players WHERE suspended))
  FROM players p JOIN accounts a ON a.player_id = p.id"
[ "$(sql mirabrilla_restored "$doors")" = '1|0' ] || { echo 'The stranger would be back in the family' >&2; exit 1; }
if compose run --rm restore switch mirabrilla_restord; then echo 'There is no database with this name' >&2; exit 1; fi
sql mirabrilla 'SELECT 1' >/dev/null || { echo 'A slip of the finger has taken the live database away' >&2; exit 1; }
compose run --rm restore switch mirabrilla_restored
compose up --detach --no-build --wait server
tries=0
until [ "$(sql mirabrilla 'SELECT count(*) FROM families')" = 1 ]; do
  tries=$((tries + 1))
  [ "$tries" -lt 30 ] || { echo 'The family that has left is still there, or both are gone' >&2; exit 1; }
  sleep 1
done
smoke --register
# an error about a row may not write this row down
if sql mirabrilla 'INSERT INTO accounts SELECT * FROM accounts'; then echo 'Two accounts have the same address' >&2; exit 1; fi
compose logs --no-color db >db.log
grep -q 'duplicate key' db.log || { echo 'The database has not written about its trouble' >&2; exit 1; }
if grep -E 'DETAIL:|CONTEXT:' db.log; then echo 'The database writes down whose row it was' >&2; exit 1; fi

step 'Staging is well. Now production'
compose stop
sh "$source/test-production.sh"
