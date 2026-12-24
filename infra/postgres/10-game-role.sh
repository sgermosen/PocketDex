#!/bin/bash
# Runs once, when the database volume is created. The game gets its own role that owns its database and nothing else:
# even with a hole in the server nobody becomes superuser of PostgreSQL.
set -euo pipefail
psql --no-psqlrc --set=ON_ERROR_STOP=1 --username="$POSTGRES_USER" --dbname=postgres <<'SQL'
\set password `cat /run/secrets/db_password`
CREATE ROLE mirabrilla LOGIN PASSWORD :'password';
CREATE DATABASE mirabrilla OWNER mirabrilla;
REVOKE ALL ON DATABASE mirabrilla FROM PUBLIC;
SQL
