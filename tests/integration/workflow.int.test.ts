import {
  S3Client,
  CreateBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { execSync } from "node:child_process";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, stopApp } from "../../apps/api/src/app.js";

const apiBaseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:18081";
const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/jejaktera";
const sysDbUrl =
  process.env.DBOS_SYSTEM_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/dbos_sys";

const appPool = new Pool({ connectionString: databaseUrl });
const sysPool = new Pool({ connectionString: sysDbUrl });
const apiPort = new URL(apiBaseUrl).port || "80";

const clearPortListeners = (port: string): void => {
  const raw = execSync(`lsof -ti :${port} || true`, { encoding: "utf8" }).trim();
  if (!raw) return;

  for (const line of raw.split("\n")) {
    const pid = Number.parseInt(line, 10);
    if (Number.isNaN(pid)) continue;
    if (pid === process.pid || pid === process.ppid) continue;
    try {
      process.kill(pid, "SIGKILL");
    } catch {}
  }
};

const fetchJson = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`request failed ${response.status}: ${await response.text()}`);
  }
  return (await response.json()) as T;
};

const fetchTimelineStatus = async (workflowId: string): Promise<string | null> => {
  const response = await fetch(`${apiBaseUrl}/wf/${workflowId}/timeline`);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`timeline request failed ${response.status}: ${await response.text()}`);
  }

  const payload = (await response.json()) as { status: string };
  return payload.status;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("integration ring", () => {
  beforeAll(async () => {
    clearPortListeners(apiPort);
    await startApp();
  });

  afterAll(async () => {
    await stopApp();
    clearPortListeners(apiPort);
    await appPool.end();
    await sysPool.end();
  });

  it("runs workflow, stores idempotent side effects, and exposes kernel endpoints", async () => {
    const receiptId = `int-${Date.now()}`;
    const started = await fetchJson<{ workflow_id: string }>(`${apiBaseUrl}/wf/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ receipt_id: receiptId, delay_ms: 250 }),
    });

    let done = false;
    for (let i = 0; i < 60; i += 1) {
      const status = await fetchTimelineStatus(started.workflow_id);
      if (status === "SUCCESS") {
        done = true;
        break;
      }
      await sleep(500);
    }

    expect(done).toBe(true);

    const sideEffects = await appPool.query(
      "select count(*)::int as c from workflow_side_effects where workflow_id = $1",
      [started.workflow_id],
    );
    expect(sideEffects.rows[0]?.c).toBe(2);

    const artifact = await appPool.query<{ id: string | number }>(
      "select id from artifact where wf_uuid = $1",
      [started.workflow_id],
    );
    const rawArtifactId = artifact.rows[0]?.id;
    const artifactId =
      typeof rawArtifactId === "string" ? Number.parseInt(rawArtifactId, 10) : rawArtifactId;
    expect(artifactId).toBeDefined();
    if (artifactId === undefined) {
      throw new Error("artifact id missing");
    }

    const steps = await fetchJson<{ steps: unknown[] }>(
      `${apiBaseUrl}/wf/${started.workflow_id}/steps`,
    );
    expect(steps.steps.length).toBeGreaterThan(0);

    const timeline = await fetchJson<{ nodes: Array<{ attachments?: unknown[] }> }>(
      `${apiBaseUrl}/wf/${started.workflow_id}/timeline`,
    );
    expect(timeline.nodes.length).toBeGreaterThan(0);
    const nodesWithAttachments = timeline.nodes.filter(
      (n) => n.attachments && n.attachments.length > 0,
    );
    expect(nodesWithAttachments.length).toBeGreaterThan(0);

    const receipts = await fetchJson<{
      cites: unknown[];
      excerpts: unknown[];
      checks: unknown[];
      bundles?: unknown[];
    }>(`${apiBaseUrl}/wf/${started.workflow_id}/receipts`);
    expect(receipts.bundles).toBeDefined();
    expect(receipts.bundles?.length).toBeGreaterThan(0);

    const artifactResponse = await fetchJson<{
      artifact_id: number;
      receipt_id: string;
      type: string;
      title: string;
      root_sha256: string;
      wf_uuid: string;
      function_id: number;
    }>(`${apiBaseUrl}/artifact/${artifactId}`);
    expect(artifactResponse.artifact_id).toBe(artifactId);
    expect(artifactResponse.receipt_id).toBe(receiptId);
    expect(artifactResponse.type).toBeDefined();
    expect(artifactResponse.root_sha256).toBeDefined();
    expect(artifactResponse.wf_uuid).toBe(started.workflow_id);

    // C3_11: Assert ordered + contiguous operation_outputs.
    const outputs = await sysPool.query<{
      function_id: number;
      function_name: string;
      output: string;
      error: string;
    }>(
      `select function_id, function_name, output, error
         from dbos.operation_outputs
        where workflow_uuid = $1
        order by function_id asc`,
      [started.workflow_id],
    );

    const allIds = outputs.rows.map((row) => row.function_id);
    const idsAreContiguous = allIds.every((id, index) => {
      if (index === 0) return true;
      return id === allIds[index - 1] + 1;
    });
    expect(idsAreContiguous).toBe(true);

    const userSteps = outputs.rows.filter(
      (row) => !row.function_name.toLowerCase().startsWith("dbos."),
    );
    expect(userSteps.map((row) => row.function_name)).toEqual([
      "resolve_source",
      "hash_bytes",
      "put_blob",
      "write_doc_rows",
      "parse_document_workflow",
      "record_side_effect_phase_1",
      "record_side_effect_phase_2",
      "probe_no_retry_http",
    ]);

    // C3_12: Assert once-only side effects + step ids
    const sideEffectsFinal = await appPool.query<{ step_name: string; c: number }>(
      "select step_name, count(*)::int as c from workflow_side_effects where workflow_id = $1 group by step_name",
      [started.workflow_id],
    );
    expect(sideEffectsFinal.rows.find((row) => row.step_name === "phase_1")?.c).toBe(1);
    expect(sideEffectsFinal.rows.find((row) => row.step_name === "phase_2")?.c).toBe(1);

    // C3_13: DB-only reconstruction test
    const timelineData = await fetchJson<{ nodes: Array<{ id: string }>; edges: unknown[] }>(
      `${apiBaseUrl}/wf/${started.workflow_id}/timeline`,
    );

    const nodeFunctionIds = timelineData.nodes
      .map((node) => {
        const parts = node.id.split(":");
        return Number.parseInt(parts[parts.length - 1] ?? "", 10);
      })
      .sort((a, b) => a - b);

    expect(nodeFunctionIds).toEqual(allIds);
  });

  it("enforces provenance and supports queue options", async () => {
    const receiptId = `queue-${Date.now()}`;
    const workflowId = `wf-custom-${Date.now()}`;

    // 1. Start with custom workflow_id and standard queue options
    const started = await fetchJson<{ workflow_id: string }>(`${apiBaseUrl}/wf/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        receipt_id: receiptId,
        workflow_id: workflowId,
        delay_ms: 100,
        queue_name: "test-queue",
        enqueue_options: {
          priority: 1,
          deduplication_id: `dedupe-${receiptId}`,
        },
      }),
    });

    expect(started.workflow_id).toBe(workflowId);

    // Wait for completion
    let done = false;
    for (let i = 0; i < 20; i += 1) {
      const status = await fetchTimelineStatus(workflowId);
      if (status === "SUCCESS") {
        done = true;
        break;
      }
      await sleep(500);
    }
    expect(done).toBe(true);

    // 2. Test partitioned queue
    const partReceiptId = `part-${Date.now()}`;
    const partWorkflowId = `wf-part-${Date.now()}`;
    await fetchJson<{ workflow_id: string }>(`${apiBaseUrl}/wf/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        receipt_id: partReceiptId,
        workflow_id: partWorkflowId,
        delay_ms: 100,
        queue_name: "test-partition-queue",
        enqueue_options: {
          partition_key: "p1",
        },
      }),
    });

    // 3. Assert provenance in metadata tables for first workflow
    const artifact = await appPool.query<{ wf_uuid: string; function_id: number }>(
      "select wf_uuid, function_id from artifact where wf_uuid = $1",
      [workflowId],
    );
    expect(artifact.rows[0].wf_uuid).toBe(workflowId);
    expect(artifact.rows[0].function_id).toBeDefined();

    const blob = await appPool.query<{ wf_uuid: string; function_id: number }>(
      "select wf_uuid, function_id from blob_ref where wf_uuid = $1",
      [workflowId],
    );
    expect(blob.rows[0].wf_uuid).toBe(workflowId);
    expect(blob.rows[0].function_id).toBeDefined();

    const derivation = await appPool.query<{ wf_uuid: string; function_id: number }>(
      "select wf_uuid, function_id from derivation where wf_uuid = $1",
      [workflowId],
    );
    expect(derivation.rows[0].wf_uuid).toBe(workflowId);
    expect(derivation.rows[0].function_id).toBeDefined();

    // 3. Verify that every artifact/blob row has a corresponding entry in dbos.operation_outputs
    const provenanceCheck = await appPool.query<{
      table_name: string;
      wf_uuid: string;
      function_id: number;
    }>(
      `select 'artifact' as table_name, wf_uuid, function_id from artifact where wf_uuid = $1
       union all
       select 'blob_ref' as table_name, wf_uuid, function_id from blob_ref where wf_uuid = $1
       union all
       select 'derivation' as table_name, wf_uuid, function_id from derivation where wf_uuid = $1
       union all
       select 'receipt_bundle' as table_name, wf_uuid, function_id from receipt_bundle where wf_uuid = $1`,
      [workflowId],
    );

    for (const row of provenanceCheck.rows) {
      const op = await sysPool.query(
        "select 1 from dbos.operation_outputs where workflow_uuid = $1 and function_id = $2",
        [row.wf_uuid, row.function_id],
      );
      expect(op.rowCount, `Missing provenance for ${row.table_name}`).toBe(1);
    }
  });

  it("returns explicit 4xx/404 for invalid client requests", async () => {
    const invalidStart = await fetch(`${apiBaseUrl}/wf/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ receiptId: "bad-key" }),
    });
    expect(invalidStart.status).toBe(400);

    const unknownType = await fetch(`${apiBaseUrl}/wf/unknown-type`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ receipt_id: "r1", delay_ms: 100 }),
    });
    expect(unknownType.status).toBe(404);

    const camelCaseDedupe = await fetch(`${apiBaseUrl}/wf/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        receipt_id: "bad-dedupe",
        enqueue_options: { deduplicationID: "x" },
      }),
    });
    expect(camelCaseDedupe.status).toBe(400);

    const camelCasePartition = await fetch(`${apiBaseUrl}/wf/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        receipt_id: "bad-partition",
        enqueue_options: { queuePartitionKey: "p1" },
      }),
    });
    expect(camelCasePartition.status).toBe(400);

    const invalidArtifactId = await fetch(`${apiBaseUrl}/artifact/not-a-number`);
    expect(invalidArtifactId.status).toBe(400);

    const missingArtifact = await fetch(`${apiBaseUrl}/artifact/999999999`);
    expect(missingArtifact.status).toBe(404);

    const missingWorkflowId = `missing-${Date.now()}`;
    const missingSteps = await fetch(`${apiBaseUrl}/wf/${missingWorkflowId}/steps`);
    expect(missingSteps.status).toBe(404);

    const missingTimeline = await fetch(`${apiBaseUrl}/wf/${missingWorkflowId}/timeline`);
    expect(missingTimeline.status).toBe(404);

    const missingReceipts = await fetch(`${apiBaseUrl}/wf/${missingWorkflowId}/receipts`);
    expect(missingReceipts.status).toBe(404);
  });

  it("writes and reads an object through SeaweedFS S3 endpoint", async () => {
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

    let lastError: unknown;
    for (let i = 0; i < 30; i += 1) {
      try {
        await s3
          .send(new CreateBucketCommand({ Bucket: bucket }))
          .catch((error: { name?: string }) => {
            if (error.name !== "BucketAlreadyOwnedByYou" && error.name !== "BucketAlreadyExists") {
              console.error("CreateBucket error:", error);
            }
          });
        const key = `integration/${Date.now()}.txt`;
        await s3.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: "seaweed-ok",
          }),
        );

        const output = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
        const body = await output.Body?.transformToString();
        expect(body).toBe("seaweed-ok");
        return;
      } catch (error) {
        lastError = error;
        console.error(`S3 attempt ${i} failed:`, error);
        await sleep(1000);
      }
    }
    throw lastError;
  });
});
