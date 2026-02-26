#!/usr/bin/env bash
set -euo pipefail

source scripts/lib/db-utils.sh

app_db="$(db_name_from_url "${DATABASE_URL:-postgresql://postgres:postgres@localhost:55432/jejaktera}")"
sys_db="$(db_name_from_url "${DBOS_SYSTEM_DATABASE_URL:-postgresql://postgres:postgres@localhost:55432/dbos_sys}")"

create_db_if_missing() {
  local db_name="$1"
  if pg_exec -d postgres -Atqc "select 1 from pg_database where datname='${db_name}'" | grep -q 1; then
    return 0
  fi
  pg_exec -d postgres -v ON_ERROR_STOP=1 -c "create database ${db_name};"
}

create_db_if_missing "$app_db"
create_db_if_missing "$sys_db"

echo "databases initialized"
