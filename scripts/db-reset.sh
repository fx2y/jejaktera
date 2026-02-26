#!/usr/bin/env bash
set -euo pipefail

source scripts/lib/db-utils.sh

app_db="$(db_name_from_url "${DATABASE_URL:?DATABASE_URL is required}")"
sys_db="$(db_name_from_url "${DBOS_SYSTEM_DATABASE_URL:?DBOS_SYSTEM_DATABASE_URL is required}")"

pg_exec -d "$app_db" -v ON_ERROR_STOP=1 -c 'drop schema if exists public cascade; create schema public;'
pg_exec -d "$sys_db" -v ON_ERROR_STOP=1 -c 'drop schema if exists dbos cascade;'

echo "schemas reset"
