#!/usr/bin/env bash
set -euo pipefail

source scripts/lib/db-utils.sh

sys_db="$(db_name_from_url "${DBOS_SYSTEM_DATABASE_URL:?DBOS_SYSTEM_DATABASE_URL is required}")"

pg_exec -d "$sys_db" -v ON_ERROR_STOP=1 -c 'select 1 from dbos.workflow_status limit 1;'
pg_exec -d "$sys_db" -v ON_ERROR_STOP=1 -c 'select 1 from dbos.operation_outputs limit 1;'

echo "dbos tables check passed"
