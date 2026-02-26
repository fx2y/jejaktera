#!/usr/bin/env node
const fs = require("node:fs");

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/replay-ocr.js <fixture.json>");
  process.exit(1);
}

const raw = fs.readFileSync(file, "utf8");
const payload = JSON.parse(raw);
console.log(JSON.stringify({ replayed: true, payload }, null, 2));
