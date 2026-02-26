#!/usr/bin/env bash

set -euo pipefail

db_name_from_url() {
  local url="$1"
  local name
  name=$(printf '%s' "$url" | sed -E 's|^[^/]+//[^/]+/([^?]+).*$|\1|')
  if [ -z "$name" ]; then
    echo "failed to parse database name from URL: $url" >&2
    exit 1
  fi
  printf '%s' "$name"
}

pg_exec() {
  docker compose exec -T pg psql -U postgres "$@"
}
