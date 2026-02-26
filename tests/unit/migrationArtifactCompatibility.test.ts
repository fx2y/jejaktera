import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("migrations/001_bootstrap.sql", "utf8");

describe("artifact migration compatibility guards", () => {
  it("renames legacy artifact table before creating artifact_legacy", () => {
    const renameIdx = migration.indexOf("alter table artifact rename to artifact_legacy;");
    const createLegacyIdx = migration.indexOf("create table if not exists artifact_legacy");

    expect(renameIdx).toBeGreaterThan(-1);
    expect(createLegacyIdx).toBeGreaterThan(-1);
    expect(renameIdx).toBeLessThan(createLegacyIdx);
  });

  it("keeps receipt_id persisted in v2 artifact rows", () => {
    expect(migration).toContain("alter table artifact add column if not exists receipt_id text;");
    expect(migration).toContain("alter table artifact alter column receipt_id set not null;");
  });
});
