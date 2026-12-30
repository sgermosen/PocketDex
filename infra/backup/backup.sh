#!/usr/bin/env bash
# Encrypted backups of the game database. How to use it: infra/README.md, "Backups and restore".
#
#   backup loop                 one backup every BACKUP_EVERY_HOURS hours, then the rotation (the container does this)
#   backup run                  one backup now
#   backup rotate               delete what is too old
#   backup list                 show what is there
#   backup check                fail when the newest backup is too old (health check)
#   backup restore FILE NEW_DB  restore into a new or empty database and compare it with the backup's own list
#   backup forget NEW_DB [yes]  before the switch: who has left PGDATABASE since the backup, leaves NEW_DB too, and whoever
#                               was paused or has a new password since then has that there as well
#   backup switch NEW_DB        put NEW_DB in the place of PGDATABASE; the old one is kept under another name
#   backup fingerprint          rows and checksum of every table of PGDATABASE
#
# Files are encrypted with age for a public key. The private key is not on the server, so somebody who steals the
# server cannot read older backups. Settings: PGHOST, PGUSER, PGDATABASE, PGPASSWORD_FILE, BACKUP_PUBLIC_KEY_FILE,
# BACKUP_EVERY_HOURS, BACKUP_KEEP_DAYS, and only for a restore BACKUP_PRIVATE_KEY_FILE.
set -euo pipefail
umask 022 # `docker exec` may start programs without one, then everybody could change the files

BACKUP_DIR=${BACKUP_DIR:-/backups}
BACKUP_EVERY_HOURS=${BACKUP_EVERY_HOURS:-6}
BACKUP_KEEP_DAYS=${BACKUP_KEEP_DAYS:-14}
BACKUP_PUBLIC_KEY_FILE=${BACKUP_PUBLIC_KEY_FILE:-/run/secrets/backup_public_key}
BACKUP_PRIVATE_KEY_FILE=${BACKUP_PRIVATE_KEY_FILE:-/run/secrets/backup_private_key}
SQL_DIR=${SQL_DIR:-/usr/local/share/backup}

# Same shape as the log lines of the server: one JSON object per line.
log() { printf '{"level":"%s","time":"%s","name":"backup","msg":"%s"}\n' "$1" "$(date -u +%FT%TZ)" "$2" >&2; }
die() { log error "$1"; exit 1; }

if [[ -s ${PGPASSWORD_FILE:-} ]]; then
  PGPASSWORD=$(<"$PGPASSWORD_FILE")
  export PGPASSWORD
fi

sql() { psql --no-psqlrc --quiet --tuples-only --no-align --field-separator=$'\t' --set=ON_ERROR_STOP=1 "$@"; }
time_of() { local name=${1##*-}; echo "${name%%.*}"; }               # .../mirabrilla-20261224T031700Z.dump.age
ago() { date -u -d "@$(($(date +%s) - $1))" +%Y%m%dT%H%M%SZ; }       # seconds -> the same form as in file names
backups() { find "$BACKUP_DIR" -maxdepth 1 -name "$PGDATABASE-*.dump.age" | sort; }

run() {
  local base seconds=$SECONDS
  grep -q '^age1' "$BACKUP_PUBLIC_KEY_FILE" 2>/dev/null || die "no public key in $BACKUP_PUBLIC_KEY_FILE: nothing is ever written without encryption"
  base="$BACKUP_DIR/$PGDATABASE-$(date -u +%Y%m%dT%H%M%SZ)"

  # The dump and the list of checksums see the same moment of the database, although families keep playing.
  export DUMP_FILE="$base.part"
  if ! sql --set=list="$base.list" --set=fingerprint="$SQL_DIR/fingerprint.sql" <<'SQL'; then
SET idle_in_transaction_session_timeout = 0;
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT pg_export_snapshot() AS snapshot \gset
\setenv DUMP_SNAPSHOT :snapshot
\! backup dump
\if :SHELL_ERROR
  DO $$ BEGIN RAISE EXCEPTION 'pg_dump or age failed'; END $$;
\endif
\o :list
\i :fingerprint
\o
COMMIT;
SQL
    rm -f "$base.part" "$base.list"
    die 'backup failed'
  fi
  {
    echo "# created $(time_of "$base")"
    echo "# postgres $(sql --command='SHOW server_version')"
    echo "# sha256 $(sha256sum <"$base.part" | cut -d' ' -f1)"
  } >>"$base.list"
  mv "$base.part" "$base.dump.age" # only complete files carry the final name
  log info "wrote $(basename "$base").dump.age, $(stat -c %s "$base.dump.age") bytes in $((SECONDS - seconds)) s"
}

# Called by run() through psql, because the snapshot lives only as long as that session.
dump() {
  # unlogged tables hold only values for minutes: challenges, nonces, counters
  pg_dump --no-unlogged-table-data --format=custom --compress=zstd:6 --snapshot="$DUMP_SNAPSHOT" |
    age --encrypt --recipients-file "$BACKUP_PUBLIC_KEY_FILE" >"$DUMP_FILE"
}

# Everything of the last two days, then the first backup of each day, and nothing older than BACKUP_KEEP_DAYS.
rotate() {
  local file time day last_day='' recent oldest
  recent=$(ago $((2 * 86400)))
  oldest=$(ago $((BACKUP_KEEP_DAYS * 86400)))
  while read -r file; do
    time=$(time_of "$file")
    day=${time%%T*}
    if [[ $time < $oldest || ($time < $recent && $day == "$last_day") ]]; then
      rm -f "$file" "${file%.dump.age}.list"
      log info "deleted $(basename "$file")"
    else
      last_day=$day
    fi
  done < <(backups)
}

# Seconds until the next backup is due. 0 or less: now.
due() {
  local newest
  newest=$(backups | tail -n 1)
  if [[ -z $newest ]]; then echo 0; else echo $(($(stat -c %Y "$newest") + BACKUP_EVERY_HOURS * 3600 - $(date +%s))); fi
}

loop() {
  local pause
  trap 'exit 0' TERM INT
  [[ -w $BACKUP_DIR ]] || die "$BACKUP_DIR is not writable for user $(id -u)"
  rm -f "$BACKUP_DIR"/*.part # left over when the machine went down during a backup
  log info "one backup every $BACKUP_EVERY_HOURS hours, kept for $BACKUP_KEEP_DAYS days"
  while true; do
    pause=$(due)
    if ((pause <= 0)); then
      # a new process, so that a failure does not end the loop; old files are only deleted after a success
      if backup run; then rotate; pause=1; else pause=300; fi
    fi
    sleep "$pause" & wait $!
  done
}

check() {
  local late
  [[ -n $(backups) ]] || die 'there is no backup yet'
  late=$(((0 - $(due)) / 3600))
  ((late < 2)) || die "the newest backup is $late hours late"
  echo ok
}

list() {
  local file
  while read -r file; do
    printf '%s  %12s bytes  %s\n' "$(time_of "$file")" "$(stat -c %s "$file")" "$file"
  done < <(backups)
}

restore() {
  local file=${1:?which file?} target=${2:?which new database?} expected tables
  [[ -f $file ]] || file="$BACKUP_DIR/$file"
  [[ -f $file ]] || die "there is no file $file"
  [[ -s $BACKUP_PRIVATE_KEY_FILE ]] || die "the private key is missing: mount it as $BACKUP_PRIVATE_KEY_FILE"
  [[ $target != "$PGDATABASE" ]] || die 'choose a new database name; afterwards, backup switch puts it in place'
  expected="${file%.dump.age}.list"
  [[ -f $expected ]] || die "there is no list $expected"
  [[ $(sha256sum <"$file" | cut -d' ' -f1) == "$(sed -n 's/^# sha256 //p' "$expected")" ]] || die 'the file is damaged: wrong checksum'

  if [[ -z $(sql --dbname=postgres --set=name="$target" <<<"SELECT 1 FROM pg_database WHERE datname = :'name'") ]]; then
    createdb --maintenance-db=postgres ${RESTORE_OWNER:+--owner="$RESTORE_OWNER"} "$target"
  fi
  tables=$(sql --dbname="$target" --command="SELECT count(*) FROM pg_stat_user_tables")
  ((tables == 0)) || die "database $target is not empty: choose another new name"

  log info "restoring $(basename "$file") into $target"
  age --decrypt --identity "$BACKUP_PRIVATE_KEY_FILE" "$file" |
    pg_restore --dbname="$target" --no-owner --no-privileges ${RESTORE_OWNER:+--role="$RESTORE_OWNER"} \
      --single-transaction --exit-on-error
  # without a hint for every system table that only an administrator may look at
  sql --dbname="$target" --command='SET client_min_messages = error' --command='ANALYZE'

  if diff <(grep -v '^#' "$expected") <(PGDATABASE=$target fingerprint) >&2; then
    log info "$target is identical to the backup: $(grep -vc '^#' "$expected") tables, $(awk -F'\t' '!/^#/ { n += $2 } END { print n + 0 }' "$expected") rows"
  else
    die "$target is different from the backup"
  fi

  # An address that nobody confirms is forgotten after 14 days, together with its family. Somebody may have confirmed it
  # after this backup, and here nobody knows: these days begin again, unless `forget` can ask the live database.
  sql --dbname="$target" --command="UPDATE accounts SET verify_sent_at = $(date +%s)000 WHERE verified_at IS NULL"
}

# A backup brings back people who have left since then, forgets who has confirmed the address, and opens doors again that
# were closed: for somebody who was paused, for a password that a stranger knew. As long as the live database is there, it
# knows better. Nobody may read any of it here: errors come without the line that they are about.
forget() {
  local target=${1:?which restored database?} sure=${2:-}
  local players
  [[ $target != "$PGDATABASE" ]] || die 'this is the live database itself: name the restored one'
  sql --command='SELECT 1' >/dev/null ||
    die "$PGDATABASE does not answer, so nobody knows what has happened since the backup. What to do by hand: docs/DEPLOYMENT.md, After a restored backup"
  # on a new machine the game has begun with an empty database: it would say that everybody has left
  players=$(sql --command='SELECT count(*) FROM players') || players=0
  ((players > 0)) ||
    die "$PGDATABASE has no families, so it knows nothing about them. Go on without forget: docs/DEPLOYMENT.md, After a restored backup"

  # not `|| die` behind the pipe: bash would then go on after a question that failed, up to the COMMIT
  trap 'log error "nothing has changed. Is a column or a table missing? Then this backup is older than the version that runs: infra/README.md, Restore in production"' EXIT
  {
    echo 'BEGIN;'
    take here 'player_id UUID PRIMARY KEY, delete_after BIGINT, verified_at BIGINT, verify_sent_at BIGINT, password_hash TEXT,
               suspended BOOLEAN, paused_at BIGINT, paused_why TEXT, paused_with_family BOOLEAN' \
      'SELECT p.id, a.delete_after, a.verified_at, a.verify_sent_at, a.password_hash,
              p.suspended, p.paused_at, p.paused_why, p.paused_with_family
         FROM players p LEFT JOIN accounts a ON a.player_id = p.id'
    take here_phones 'id UUID PRIMARY KEY' 'SELECT id FROM sessions'
    take here_codes 'hash TEXT PRIMARY KEY' 'SELECT code_hash FROM pair_codes UNION SELECT token_hash FROM email_tokens'
    take here_friendships 'id UUID PRIMARY KEY' 'SELECT id FROM friendships'
    take here_ended 'id UUID PRIMARY KEY, a_id UUID, b_id UUID, since BIGINT, ended_at BIGINT, ended_by UUID' \
      'SELECT id, a_id, b_id, since, ended_at, ended_by FROM ended_friendships'
    take here_log 'id BIGINT PRIMARY KEY, at BIGINT, staff_id UUID, actor TEXT, action TEXT, target TEXT, detail JSONB' \
      "SELECT id, at, staff_id, actor, action, target, detail FROM audit WHERE detail ->> 'why' IS NOT NULL"
    cat "$SQL_DIR/forget.sql"
    if [[ $sure == yes ]]; then echo 'COMMIT;'; else echo 'ROLLBACK;'; fi
  } | sql --set=VERBOSITY=terse --set=SHOW_CONTEXT=never --dbname="$target"
  trap - EXIT
  if [[ $sure == yes ]]; then echo "Done in $target."; else echo "Nothing is changed yet. When these numbers can be true: forget $target yes"; fi
}

# What the live database has, as a table for forget.sql. COPY keeps "nothing" (\N) and "empty" apart.
take() {
  local table=$1 columns=$2 rows=$3
  echo "CREATE TEMP TABLE $table ($columns);"
  echo "COPY $table FROM STDIN;"
  sql --command="COPY ($rows) TO STDOUT"
  echo '\.'
}

switch() {
  local target=${1:?which database?} old
  old="${PGDATABASE}_before_$(date -u +%Y%m%d_%H%M%S)"
  sql --dbname=postgres --set=live="$PGDATABASE" --set=new="$target" --set=old="$old" <<'SQL'
SELECT count(pg_terminate_backend(pid)) FROM pg_stat_activity WHERE datname IN (:'live', :'new') \g /dev/null
-- both or none: after a name with a slip of the finger the game still has its database
BEGIN;
ALTER DATABASE :"live" RENAME TO :"old";
ALTER DATABASE :"new" RENAME TO :"live";
COMMIT;
SQL
  log info "$target is now $PGDATABASE; the former database is called $old"
}

fingerprint() { sql --file="$SQL_DIR/fingerprint.sql"; }

case ${1:-} in
  loop | run | dump | rotate | list | check | fingerprint | restore | forget | switch) "$@" ;;
  *) sed -n '2,/^set -euo/ { /^set/d; s/^# \{0,1\}//; p }' "$0"; exit 2 ;;
esac
