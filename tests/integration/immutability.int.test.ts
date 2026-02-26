import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/jejaktera";
const appPool = new Pool({ connectionString: databaseUrl });

describe("immutability integration", () => {
  beforeAll(async () => {
    // Ensure we have some data to try and mutate
    // This assumes migrations have run and we might have data from other tests
    // or we can insert some test data here.
    await appPool.query(
      "INSERT INTO blob_ref (sha256, bytes, mime, object_key, wf_uuid, function_id) VALUES ('fake-sha', 10, 'text/plain', 'fake-key', 'fake-wf', 0) ON CONFLICT DO NOTHING",
    );
    await appPool.query(
      "INSERT INTO artifact (receipt_id, type, title, root_sha256, scope, owner_id, wf_uuid, function_id) VALUES ('fake-rcpt', 'test', 'Test Title', 'fake-sha', 'priv', 'user1', 'fake-wf', 1) ON CONFLICT DO NOTHING",
    );
  });

  afterAll(async () => {
    await appPool.end();
  });

  it("blocks updates to blob_ref", async () => {
    await expect(
      appPool.query("UPDATE blob_ref SET mime = 'application/json' WHERE sha256 = 'fake-sha'"),
    ).rejects.toThrow("immutable table");
  });

  it("blocks deletes from blob_ref", async () => {
    await expect(appPool.query("DELETE FROM blob_ref WHERE sha256 = 'fake-sha'")).rejects.toThrow(
      "immutable table",
    );
  });

  it("blocks updates to artifact", async () => {
    await expect(
      appPool.query("UPDATE artifact SET title = 'New Title' WHERE receipt_id = 'fake-rcpt'"),
    ).rejects.toThrow("immutable table");
  });

  it("blocks deletes from artifact", async () => {
    await expect(
      appPool.query("DELETE FROM artifact WHERE receipt_id = 'fake-rcpt'"),
    ).rejects.toThrow("immutable table");
  });
});
