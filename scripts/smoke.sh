#!/usr/bin/env bash
set -euo pipefail

api_pid=""
ui_pid=""
api_base_url="${API_BASE_URL:-http://127.0.0.1:18081}"
ui_port="${UI_PORT:-13000}"
api_port="$(printf '%s' "$api_base_url" | sed -E 's|^https?://[^:]+:([0-9]+).*$|\1|')"

clear_port_listeners() {
  local port="$1"
  echo "Clearing port $port..."
  local pids
  pids="$(lsof -ti :"$port" || true)"
  if [ -n "$pids" ]; then
    for pid in $pids; do
      pkill -P "$pid" >/dev/null 2>&1 || true
      kill -9 "$pid" >/dev/null 2>&1 || true
    done
    
    # Wait for port to be free
    for _ in $(seq 1 20); do
      if ! lsof -ti :"$port" >/dev/null 2>&1; then
        return 0
      fi
      sleep 0.5
    done
    echo "Warning: Port $port still occupied after kill"
  fi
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

mise run api:start >/tmp/jejaktera-api-smoke.log 2>&1 &
api_pid="$!"
mise run ui:start >/tmp/jejaktera-ui-smoke.log 2>&1 &
ui_pid="$!"

for _ in $(seq 1 60); do
  if curl -fsS "${api_base_url}/healthz" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done

# Terminal check: fail if still not healthy
curl -fsS "${api_base_url}/healthz" >/dev/null
curl -fsS "http://127.0.0.1:${ui_port}" >/dev/null

wf_id=$(curl -fsS -X POST "${api_base_url}/wf/ingest" \
  -H 'content-type: application/json' \
  -d '{"receipt_id":"smoke-receipt","delay_ms":250}' | jq -r '.workflow_id')

for _ in $(seq 1 60); do
  status=$(curl -fsS "${api_base_url}/wf/${wf_id}/timeline" | jq -r '.status')
  if [ "$status" = "SUCCESS" ]; then
    break
  fi
  sleep 1
done

curl -fsS "${api_base_url}/wf/${wf_id}/timeline" | jq -e '.nodes | length >= 1' >/dev/null

echo "smoke passed"
