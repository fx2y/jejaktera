#!/usr/bin/env bash
set -euo pipefail

OUT_DIR="evidence"
mkdir -p "$OUT_DIR"
BUNDLE_ID="$(date -u +%Y%m%dT%H%M%SZ)"
BUNDLE_DIR="$OUT_DIR/bundle-$BUNDLE_ID"
mkdir -p "$BUNDLE_DIR"
FILE="$BUNDLE_DIR/evidence.json"

jq -n --arg id "$BUNDLE_ID" --arg ts "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
  '{bundle_id: $id, timestamp: $ts, commands: []}' > "$FILE"

failed=0

run_and_record() {
  local ring="$1"
  local key="$2"
  local cmd="$3"
  local log_file="$BUNDLE_DIR/${key}.log"

  echo "running [$ring] $cmd"
  set +e
  bash -lc "$cmd" >"$log_file" 2>&1
  local code=$?
  set -e

  jq \
    --arg ring "$ring" \
    --arg key "$key" \
    --arg cmd "$cmd" \
    --arg log "$log_file" \
    --argjson exit_code "$code" \
    '.commands += [{
      ring: $ring,
      key: $key,
      cmd: $cmd,
      log: $log,
      exit_code: $exit_code,
      status: (if $exit_code == 0 then "green" else "red" end)
    }]' \
    "$FILE" > "$FILE.tmp" && mv "$FILE.tmp" "$FILE"

  if [ "$code" -ne 0 ]; then
    failed=1
  fi
}

run_and_record "R0" "verify" "mise run verify"
run_and_record "R1" "test_int" "mise run test:int"
run_and_record "R1" "dbos_tables_check" "mise run dbos:tables:check"
run_and_record "R1" "receipts_golden" "mise run receipts:golden"
run_and_record "R2" "test_chaos" "mise run test:chaos"
run_and_record "R2" "perf_budgets" "mise run perf:budgets"
run_and_record "R2" "fixtures_refresh" "mise run fixtures:refresh"

r0_status="$(jq -r '[.commands[] | select(.ring=="R0") | .exit_code == 0] | all | if . then "green" else "red" end' "$FILE")"
r1_status="$(jq -r '[.commands[] | select(.ring=="R1") | .exit_code == 0] | all | if . then "green" else "red" end' "$FILE")"
r2_status="$(jq -r '[.commands[] | select(.ring=="R2") | .exit_code == 0] | all | if . then "green" else "red" end' "$FILE")"
overall_status="green"
if [ "$r0_status" != "green" ] || [ "$r1_status" != "green" ] || [ "$r2_status" != "green" ]; then
  overall_status="red"
fi

jq --arg r0 "$r0_status" --arg r1 "$r1_status" --arg r2 "$r2_status" --arg overall "$overall_status" \
  '.rings = {R0: $r0, R1: $r1, R2: $r2, overall: $overall}' \
  "$FILE" > "$FILE.tmp" && mv "$FILE.tmp" "$FILE"

if docker compose exec -T pg psql -U postgres -d jejaktera -t -A -c "select 1" >/dev/null 2>&1 \
  && docker compose exec -T pg psql -U postgres -d dbos_sys -t -A -c "select 1" >/dev/null 2>&1; then
  APP_STATS=$(docker compose exec -T pg psql -U postgres -d jejaktera -t -A -c "
    SELECT json_build_object(
      'blob_ref_count', (SELECT count(*) FROM blob_ref),
      'artifact_count', (SELECT count(*) FROM artifact),
      'derivation_count', (SELECT count(*) FROM derivation),
      'receipt_bundle_count', (SELECT count(*) FROM receipt_bundle)
    );" | grep '^{')
  DBOS_STATS=$(docker compose exec -T pg psql -U postgres -d dbos_sys -t -A -c "
    SELECT json_build_object(
      'operation_outputs_count', (SELECT count(*) FROM dbos.operation_outputs),
      'workflow_status_count', (SELECT count(*) FROM dbos.workflow_status)
    );" | grep '^{')

  metadata_query="select wf_uuid,function_id from artifact union all select wf_uuid,function_id from blob_ref union all select wf_uuid,function_id from derivation union all select wf_uuid,function_id from receipt_bundle"
  metadata_rows="$(docker compose exec -T pg psql -U postgres -d jejaktera -t -A -F ',' -c "$metadata_query")"
  orphan_metadata_count=0
  while IFS=',' read -r wf_uuid function_id; do
    if [ -z "${wf_uuid:-}" ] || [ -z "${function_id:-}" ]; then
      continue
    fi
    exists_query="select 1 from dbos.operation_outputs where workflow_uuid = '$wf_uuid' and function_id = $function_id limit 1"
    exists="$(docker compose exec -T pg psql -U postgres -d dbos_sys -t -A -c "$exists_query" | tr -d '[:space:]')"
    if [ "$exists" != "1" ]; then
      orphan_metadata_count=$((orphan_metadata_count + 1))
    fi
  done <<< "$metadata_rows"

  if [ -z "$APP_STATS" ]; then
    APP_STATS="{}"
  fi
  if [ -z "$DBOS_STATS" ]; then
    DBOS_STATS="{}"
  fi

  jq --argjson app "$APP_STATS" --argjson dbos "$DBOS_STATS" --argjson orphans "$orphan_metadata_count" \
    '.sql_snapshot = {app_db: $app, dbos_db: $dbos, orphan_metadata_count: $orphans}' \
    "$FILE" > "$FILE.tmp" && mv "$FILE.tmp" "$FILE"
else
  jq '.sql_snapshot_error = "postgres app/system DB unavailable for snapshot"' "$FILE" > "$FILE.tmp" && mv "$FILE.tmp" "$FILE"
fi

if [ -f apps/api/openapi.json ]; then
  OPENAPI_SHA="$(sha256sum apps/api/openapi.json | awk '{print $1}')"
  jq --arg sha "$OPENAPI_SHA" '.openapi = {path: "apps/api/openapi.json", sha256: $sha}' "$FILE" > "$FILE.tmp" && mv "$FILE.tmp" "$FILE"
fi

echo "Evidence bundle created: $FILE"
jq . "$FILE"

if [ "$failed" -ne 0 ]; then
  exit 1
fi
