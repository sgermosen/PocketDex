#!/bin/sh
# Restore drill: does this backup really bring everything back? Uses a throwaway PostgreSQL and touches nothing else.
# Do it every three months on your own computer, where the private key is. The .list file must lie next to the backup.
#
#   sh infra/backup/drill.sh mirabrilla-20261224T031700Z.dump.age backup-private-key.txt
set -eu
if [ $# -ne 2 ]; then echo 'Use: sh infra/backup/drill.sh FILE.dump.age PRIVATE_KEY_FILE' >&2; exit 2; fi
absolute() { echo "$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; }
file=$(absolute "$1")
key=$(absolute "$2")
name=backup-drill-$$
start=$(date +%s)

docker image inspect mirabrilla-backup >/dev/null 2>&1 || docker build --quiet --tag mirabrilla-backup "$(dirname "$0")" >/dev/null
trap 'docker rm --force --volumes "$name" >/dev/null 2>&1; docker network rm "$name" >/dev/null 2>&1' EXIT
docker network create "$name" >/dev/null
# The backup tool is built on the image of the database, so the versions always fit.
docker run --detach --name "$name" --network "$name" --network-alias db --entrypoint docker-entrypoint.sh \
  --env POSTGRES_PASSWORD=drill --env PGHOST= --env PGUSER=postgres --env PGDATABASE=postgres mirabrilla-backup postgres >/dev/null
tries=0
until docker exec "$name" pg_isready --quiet --host=127.0.0.1; do
  tries=$((tries + 1))
  [ "$tries" -lt 60 ] || { docker logs --tail 20 "$name" >&2; exit 1; }
  sleep 1
done

# as the owner of the key file, so that nobody else has to be able to read it
docker run --rm --network "$name" --user "$(id -u):$(id -g)" --env PGUSER=postgres --env PGPASSWORD=drill \
  --volume "$(dirname "$file"):/backups:ro" --volume "$key:/run/secrets/backup_private_key:ro" \
  mirabrilla-backup restore "$(basename "$file")" drill

docker exec "$name" psql --no-psqlrc --dbname=drill --command='
  SELECT (SELECT count(*) FROM families) AS families, (SELECT count(*) FROM players) AS players,
         (SELECT max(last_day) FROM families) AS newest_day'
echo "The drill took $(($(date +%s) - start)) seconds. Do the numbers look right?"
