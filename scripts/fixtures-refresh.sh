#!/usr/bin/env bash
set -euo pipefail

mkdir -p fixtures/docs fixtures/parsed fixtures/ocr fixtures/receipts

if [ ! -f fixtures/ocr/scan.json ]; then
  cat > fixtures/ocr/scan.json <<'JSON'
{"engine":"glm-ocr","version":"stub","text":"example ocr output"}
JSON
fi

echo "fixtures refreshed"
