#!/usr/bin/env bash
set -euo pipefail

mkdir -p .tmp
hyperfine --warmup 1 --runs 3 --export-json .tmp/hyperfine-unit.json 'mise run test:unit' >/dev/null
mean=$(jq '.results[0].mean' .tmp/hyperfine-unit.json)
limit=30

if awk "BEGIN{exit !($mean <= $limit)}"; then
  echo "R0 perf budget ok: ${mean}s <= ${limit}s"
else
  echo "R0 perf budget exceeded: ${mean}s > ${limit}s" >&2
  exit 1
fi

hyperfine --warmup 0 --runs 1 --export-json .tmp/hyperfine-int.json 'mise run test:int' >/dev/null
mean_int=$(jq '.results[0].mean' .tmp/hyperfine-int.json)
limit_int=180

if awk "BEGIN{exit !($mean_int <= $limit_int)}"; then
  echo "R1 perf budget ok: ${mean_int}s <= ${limit_int}s"
else
  echo "R1 perf budget exceeded: ${mean_int}s > ${limit_int}s" >&2
  exit 1
fi
