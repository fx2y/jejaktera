import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedCompletedWorkflow, startKernelApp, stopKernelApp } from "./helpers/workflowHarness.js";

const apiBaseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:18081";
const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/jejaktera";
const sysDbUrl =
  process.env.DBOS_SYSTEM_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/dbos_sys";
const appPool = new Pool({ connectionString: databaseUrl });
const sysPool = new Pool({ connectionString: sysDbUrl });

const endpoint = process.env.SEAWEED_S3_ENDPOINT ?? "http://127.0.0.1:18333";
const s3 = new S3Client({
  endpoint,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.SEAWEED_S3_ACCESS_KEY ?? "any",
    secretAccessKey: process.env.SEAWEED_S3_SECRET_KEY ?? "any",
  },
});

let seededWorkflowId = "";

describe("DB proof suite", () => {
  beforeAll(async () => {
    await startKernelApp(apiBaseUrl);
    seededWorkflowId = await seedCompletedWorkflow(apiBaseUrl, {
      receipt_id: `db-proof-${Date.now()}`,
      delay_ms: 100,
      workflow_id: `wf-db-proof-${Date.now()}`,
    });
  });

  afterAll(async () => {
    await stopKernelApp(apiBaseUrl);
    await appPool.end();
    await sysPool.end();
  });

  it("proves sha256 bytes match between blob_ref and Seaweed S3 object", async () => {
    const blobResult = await appPool.query<{
      sha256: string;
      object_key: string;
      bucket: string;
      bytes: string | number;
    }>(
      `select sha256, object_key, bucket, bytes
         from blob_ref
        where wf_uuid = $1
        order by created_at desc
        limit 1`,
      [seededWorkflowId],
    );

    expect(blobResult.rowCount, "expected blob_ref row for seeded workflow").toBe(1);
    const blob = blobResult.rows[0];
    if (!blob) throw new Error("missing seeded blob");

    const s3Response = await s3.send(
      new GetObjectCommand({
        Bucket: blob.bucket,
        Key: blob.object_key,
      }),
    );
    const bodyBytes = await s3Response.Body?.transformToByteArray();
    if (!bodyBytes) throw new Error("S3 body is empty");

    const computedSha = createHash("sha256").update(bodyBytes).digest("hex");
    expect(computedSha).toBe(blob.sha256);
    const blobBytes = typeof blob.bytes === "string" ? Number.parseInt(blob.bytes, 10) : blob.bytes;
    expect(bodyBytes.length).toBe(blobBytes);
  });

  it("proves derivation rows are real workflow evidence with DBOS provenance", async () => {
    const derivations = await appPool.query<{
      id: number;
      function_id: number;
      in_sha256: string[];
      out_sha256: string[];
    }>(
      `select id, function_id, in_sha256, out_sha256
         from derivation
        where wf_uuid = $1
        order by function_id asc`,
      [seededWorkflowId],
    );

    expect(derivations.rowCount, "expected derivation row(s) from workflow").toBeGreaterThan(0);

    const blobs = await appPool.query<{ sha256: string }>(
      "select sha256 from blob_ref where wf_uuid = $1 order by created_at asc",
      [seededWorkflowId],
    );
    const knownBlobHashes = new Set(blobs.rows.map((row) => row.sha256));

    for (const row of derivations.rows) {
      expect(row.in_sha256.length).toBeGreaterThan(0);
      expect(row.out_sha256.length).toBeGreaterThan(0);
      for (const sha of row.in_sha256) {
        expect(knownBlobHashes.has(sha), `unknown derivation input sha=${sha}`).toBe(true);
      }
      for (const sha of row.out_sha256) {
        expect(knownBlobHashes.has(sha), `unknown derivation output sha=${sha}`).toBe(true);
      }

      const provenance = await sysPool.query(
        "select 1 from dbos.operation_outputs where workflow_uuid = $1 and function_id = $2",
        [seededWorkflowId, row.function_id],
      );
      expect(provenance.rowCount, `missing provenance for derivation ${row.id}`).toBe(1);
    }
  });
});
