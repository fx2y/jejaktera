import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("migrations/001_bootstrap.sql", "utf8");

describe("cycle2 anti-scope guard", () => {
  it("keeps chunk/search DDL out of migration bootstrap", () => {
    expect(migration).not.toContain("create table if not exists chunks");
    expect(migration).not.toContain("chunks_bm25");
    expect(migration).not.toContain("chunks_hnsw");
    expect(migration).not.toContain("embedding vector(");
  });

  it("keeps anti-scope keywords out of runtime source paths", () => {
    const hits = execSync(
      "rg -n -i '\\b(chunks|chunking|embedding|rag)\\b' apps/api/src apps/ui/src || true",
      {
        encoding: "utf8",
      },
    ).trim();

    expect(hits).toBe("");
  });
});
