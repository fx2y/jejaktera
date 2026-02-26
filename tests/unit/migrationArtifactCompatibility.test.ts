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

  it("defines doc authority table after blob_ref", () => {
    const blobRefIdx = migration.indexOf("create table if not exists blob_ref");
    const docIdx = migration.indexOf("create table if not exists doc");
    expect(blobRefIdx).toBeGreaterThan(-1);
    expect(docIdx).toBeGreaterThan(-1);
    expect(docIdx).toBeGreaterThan(blobRefIdx);
    expect(migration).toContain("source_sha256 text not null references blob_ref(sha256)");
  });

  it("extends artifact for doc_id and root_deriv_id", () => {
    expect(migration).toContain("alter table artifact add column if not exists doc_id bigint;");
    expect(migration).toContain(
      "alter table artifact add column if not exists root_deriv_id bigint;",
    );
  });

  it("enforces transform idempotence key in derivation", () => {
    expect(migration).toContain(
      "create unique index if not exists deriv_unique_transform on derivation(transform,params_sha,in_sha256);",
    );
  });

  it("applies immutability to doc table", () => {
    expect(migration).toContain(
      "if not exists (select 1 from pg_trigger where tgname = 'doc_immut') then",
    );
    expect(migration).toContain("create trigger doc_immut before update or delete on doc");
  });
});
