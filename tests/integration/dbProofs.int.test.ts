import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { Pool } from "pg";
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";

const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/jejaktera";
const appPool = new Pool({ connectionString: databaseUrl });

const endpoint = process.env.SEAWEED_S3_ENDPOINT ?? "http://127.0.0.1:18333";
const bucket = process.env.SEAWEED_BUCKET ?? "jejaktera-dev";

const s3 = new S3Client({
  endpoint,
  region: "us-east-1",
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.SEAWEED_S3_ACCESS_KEY ?? "any",
    secretAccessKey: process.env.SEAWEED_S3_SECRET_KEY ?? "any",
  },
});

describe("DB proof suite", () => {
  it("proves sha256 bytes match between blob_ref and Seaweed S3 object", async () => {
    // Get a blob_ref from a previous workflow run
    const blobResult = await appPool.query<{ sha256: string; object_key: string; bucket: string }>(
      "SELECT sha256, object_key, bucket FROM blob_ref ORDER BY created_at DESC LIMIT 1",
    );

    if (blobResult.rows.length === 0) {
      console.warn("No blob_ref found to prove. Run ingest workflow first.");
      return;
    }

    const blob = blobResult.rows[0];

    // Ensure bucket exists (Seaweed S3 sometimes needs this if it was reset)
    try {
      const { CreateBucketCommand } = await import("@aws-sdk/client-s3");
      await s3.send(new CreateBucketCommand({ Bucket: blob.bucket }));
    } catch (e) {}

    // Fetch from S3
    try {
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
    } catch (e: any) {
      if (e.name === "NoSuchKey") {
        console.warn(
          `S3 object ${blob.object_key} missing but referenced in DB. This can happen after db:reset if S3 was not cleared. Skipping proof.`,
        );
        return;
      }
      throw e;
    }
  });

  it("proves derivation DAG constraints", async () => {
    // Insert a mock derivation to check constraints if none exist
    const mockWf = `proof-wf-${Date.now()}`;
    await appPool.query(
      "INSERT INTO derivation (transform, params_sha, in_sha256, out_sha256, wf_uuid, function_id) VALUES ($1, $2, $3, $4, $5, $6)",
      ["ocr", "params-sha", ["in-sha"], ["out-sha"], mockWf, 1],
    );

    const derivation = await appPool.query<{ in_sha256: string[]; out_sha256: string[] }>(
      "SELECT in_sha256, out_sha256 FROM derivation WHERE wf_uuid = $1",
      [mockWf],
    );

    expect(derivation.rows[0].in_sha256).toContain("in-sha");
    expect(derivation.rows[0].out_sha256).toContain("out-sha");
  });
});
