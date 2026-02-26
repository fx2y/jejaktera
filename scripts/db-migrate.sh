#!/usr/bin/env bash
set -euo pipefail

source scripts/lib/db-utils.sh

app_db="$(db_name_from_url "${DATABASE_URL:?DATABASE_URL is required}")"

for f in migrations/*.sql; do
  pg_exec -d "$app_db" -v ON_ERROR_STOP=1 -f - < "$f"
done

echo "migrations applied"
