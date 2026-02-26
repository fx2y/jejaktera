#!/usr/bin/env bash
set -euo pipefail

if ! command -v fnox >/dev/null 2>&1; then
  echo "fnox not installed; run mise install first" >&2
  exit 1
fi

if [ ! -d .fnox ]; then
  fnox init >/dev/null 2>&1 || true
fi

set_secret_if_missing() {
  local key="$1"
  local value="$2"
  if fnox get "$key" >/dev/null 2>&1; then
    return 0
  fi
  fnox set "$key" "$value" >/dev/null 2>&1 || true
}

set_secret_if_missing DATABASE_URL "${DATABASE_URL:-postgresql://postgres:postgres@localhost:55432/jejaktera}"
set_secret_if_missing DBOS_SYSTEM_DATABASE_URL "${DBOS_SYSTEM_DATABASE_URL:-postgresql://postgres:postgres@localhost:55432/dbos_sys}"
set_secret_if_missing SEAWEED_S3_ENDPOINT "${SEAWEED_S3_ENDPOINT:-http://127.0.0.1:18333}"

echo "fnox secrets initialized (or already present)"
