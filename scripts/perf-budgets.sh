#!/usr/bin/env bash
set -euo pipefail

mkdir -p .tmp
hyperfine --warmup 1 --runs 3 --export-json .tmp/hyperfine-unit.json 'pnpm -w test:unit' >/dev/null
mean=$(jq '.results[0].mean' .tmp/hyperfine-unit.json)
limit=30

if awk "BEGIN{exit !($mean <= $limit)}"; then
  echo "perf budget ok: ${mean}s <= ${limit}s"
else
  echo "perf budget exceeded: ${mean}s > ${limit}s" >&2
  exit 1
fi
