#!/usr/bin/env bash
set -euo pipefail

api_pid=""
ui_pid=""
api_base_url="${API_BASE_URL:-http://127.0.0.1:18081}"
ui_port="${UI_PORT:-13000}"
api_port="$(printf '%s' "$api_base_url" | sed -E 's|^https?://[^:]+:([0-9]+).*$|\1|')"

clear_port_listeners() {
  local port="$1"
  local pids
  pids="$(lsof -ti :"$port" || true)"
  if [ -z "$pids" ]; then
    return 0
  fi

  for pid in $pids; do
    pkill -P "$pid" >/dev/null 2>&1 || true
    kill -9 "$pid" >/dev/null 2>&1 || true
  done
}

cleanup() {
  if [ -n "$api_pid" ]; then
    pkill -P "$api_pid" >/dev/null 2>&1 || true
    kill "$api_pid" >/dev/null 2>&1 || true
  fi
  if [ -n "$ui_pid" ]; then
    pkill -P "$ui_pid" >/dev/null 2>&1 || true
    kill "$ui_pid" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

clear_port_listeners "$api_port"
clear_port_listeners "$ui_port"

pnpm -C apps/api dev >/tmp/jejaktera-api-smoke.log 2>&1 &
api_pid="$!"
pnpm -C apps/ui dev >/tmp/jejaktera-ui-smoke.log 2>&1 &
ui_pid="$!"

for _ in $(seq 1 60); do
  if curl -fsS "${api_base_url}/healthz" >/dev/null; then
    break
  fi
  sleep 1
done

curl -fsS "${api_base_url}/healthz" >/dev/null
curl -fsS "http://127.0.0.1:${ui_port}" >/dev/null

wf_id=$(curl -fsS -X POST "${api_base_url}/api/workflows/ingest" \
  -H 'content-type: application/json' \
  -d '{"receiptId":"smoke-receipt","delayMs":250}' | jq -r '.workflowId')

for _ in $(seq 1 60); do
  status=$(curl -fsS "${api_base_url}/api/workflows/${wf_id}" | jq -r '.status')
  if [ "$status" = "SUCCESS" ]; then
    break
  fi
  sleep 1
done

curl -fsS "${api_base_url}/api/timeline?limit=5" | jq -e '.items | length >= 1' >/dev/null

echo "smoke passed"
