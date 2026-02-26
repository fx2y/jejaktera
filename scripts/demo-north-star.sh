#!/usr/bin/env bash
# North-Star Demo: Start -> Kill -> Resume -> Verify
set -euo pipefail

API_BASE_URL="${API_BASE_URL:-http://127.0.0.1:18081}"
API_PORT="$(printf '%s' "$API_BASE_URL" | sed -E 's|^https?://[^:]+:([0-9]+).*$|\1|')"

clear_listeners() {
  local port="${1:-$API_PORT}"
  echo "Clearing listeners on port $port..."
  local pids
  pids="$(lsof -ti :"$port" || true)"
  if [ -n "$pids" ]; then
    kill -9 $pids >/dev/null 2>&1 || true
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
  [ -z "${API_PID:-}" ] || { pkill -P "$API_PID" >/dev/null 2>&1 || true; kill "$API_PID" >/dev/null 2>&1 || true; }
}
trap cleanup EXIT

echo "--- 1. Resetting Environment ---"
clear_listeners
mise run db:reset
mise run db:migrate

echo "--- 2. Starting API ---"
mise run api:start >/tmp/jejaktera-demo.log 2>&1 &
API_PID=$!

echo "--- 3. Waiting for Health ---"
for _ in $(seq 1 30); do
  curl -fsS "${API_BASE_URL}/healthz" >/dev/null 2>&1 && break
  sleep 1
done

echo "--- 4. Starting Workflow ---"
WF_ID=$(curl -fsS -X POST "${API_BASE_URL}/wf/ingest" \
  -H 'content-type: application/json' \
  -d '{"receipt_id":"demo-receipt","delay_ms":5000}' | jq -r '.workflow_id')
echo "Workflow ID: $WF_ID"

sleep 2
echo "--- 5. Simulating Crash (SIGKILL) ---"
kill -9 "$API_PID"
clear_listeners

echo "--- 6. Restarting API for Recovery ---"
mise run api:start >>/tmp/jejaktera-demo.log 2>&1 &
API_PID=$!

echo "--- Waiting for Recovery Health ---"
for _ in $(seq 1 30); do
  curl -fsS "${API_BASE_URL}/healthz" >/dev/null 2>&1 && break
  sleep 1
done

echo "--- 7. Polling for Completion ---"
for _ in $(seq 1 60); do
  STATUS=$(curl -fsS "${API_BASE_URL}/wf/${WF_ID}/timeline" | jq -r '.status')
  echo "Status: $STATUS"
  [ "$STATUS" = "SUCCESS" ] && break
  sleep 2
done

echo "--- 8. Verifying DAG nodes ---"
NODES=$(curl -fsS "${API_BASE_URL}/wf/${WF_ID}/timeline" | jq -r '.nodes | length')
echo "Timeline Nodes: $NODES"

[ "$NODES" -ge 4 ] && echo "--- DEMO PASSED ---" || { echo "--- DEMO FAILED ---"; exit 1; }
