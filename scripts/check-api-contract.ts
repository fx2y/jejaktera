import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { openApiSpec } from "../apps/api/src/contracts/openapi.js";

const main = async (): Promise<void> => {
  const outputPath = resolve("apps/api/openapi.json");
  const rendered = `${JSON.stringify(openApiSpec, null, 2)}\n`;
  const shouldWrite = process.argv.includes("--write");

  if (shouldWrite) {
    await writeFile(outputPath, rendered, "utf8");
    console.log("openapi snapshot written");
    return;
  }

  let current = "";
  try {
    current = await readFile(outputPath, "utf8");
  } catch {
    console.error("openapi snapshot missing. run: pnpm -w api:contract -- --write");
    process.exit(1);
  }

  if (current !== rendered) {
    console.error("openapi snapshot drift detected");
    process.exit(1);
  }

  console.log("openapi snapshot stable");
};

void main();
