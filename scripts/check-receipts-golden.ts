import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const main = async (): Promise<void> => {
  const fixturePath = resolve("fixtures/receipts/sample.json");
  const raw = await readFile(fixturePath, "utf8");
  const parsed = JSON.parse(raw) as { citations?: unknown[] };

  if (!Array.isArray(parsed.citations) || parsed.citations.length < 1) {
    console.error("receipts gate failed: citations missing");
    process.exit(1);
  }

  console.log("receipts gate passed");
};

void main();
