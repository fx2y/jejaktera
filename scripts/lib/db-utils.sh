#!/usr/bin/env bash

set -euo pipefail

db_name_from_url() {
  local url="$1"
  local name
  name=$(printf '%s' "$url" | sed -E 's|^[^/]+//[^/]+/[^/:]+:[0-9]+/([^?]+).*$|\1|')
  # If the above fails, try without port
  if [[ "$name" == "$url" ]]; then
    name=$(printf '%s' "$url" | sed -E 's|^[^/]+//[^/]+/([^?]+).*$|\1|')
  fi
  # If it's still a full URL or empty, try a more robust pattern
  if [[ "$name" == "$url" || -z "$name" ]]; then
    name="${url##*/}"
    name="${name%%\?*}"
  fi
  printf '%s' "$name"
}

pg_exec() {
  docker compose exec -T pg psql -U postgres "$@"
}
