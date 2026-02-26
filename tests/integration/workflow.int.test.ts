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
      const timeline = await fetchJson<{ status: string; nodes: unknown[]; edges: unknown[] }>(
        `${apiBaseUrl}/wf/${started.workflow_id}/timeline`,
      );
      if (timeline.status === "SUCCESS") {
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
      "select id from artifact where receipt_id = $1",
      [receiptId],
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

    const timeline = await fetchJson<{ nodes: unknown[] }>(
      `${apiBaseUrl}/wf/${started.workflow_id}/timeline`,
    );
    expect(timeline.nodes.length).toBeGreaterThan(0);

    const receipts = await fetchJson<{ cites: unknown[]; excerpts: unknown[]; checks: unknown[] }>(
      `${apiBaseUrl}/wf/${started.workflow_id}/receipts`,
    );
    expect(receipts.cites).toEqual([]);
    expect(receipts.excerpts).toEqual([]);
    expect(receipts.checks).toEqual([]);

    const artifactResponse = await fetchJson<{ artifact_id: number }>(
      `${apiBaseUrl}/artifact/${artifactId}`,
    );
    expect(artifactResponse.artifact_id).toBe(artifactId);

    // C3_11: Assert ordered operation_outputs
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

    // We expect 4 user steps + DBOS.sleep
    // Note: DBOS system steps (like sleep) might also be in operation_outputs depending on version
    const userSteps = outputs.rows.filter(
      (r) => !r.function_name.toLowerCase().startsWith("dbos."),
    );
    expect(userSteps.length).toBe(4);
    const ids = userSteps.map((r) => r.function_id);
    const isContiguous = ids.every((v, i) => i === 0 || v > ids[i - 1]);
    expect(isContiguous).toBe(true);

    // C3_12: Assert once-only side effects + step ids
    const sideEffectsFinal = await appPool.query<{ step_name: string; c: number }>(
      "select step_name, count(*)::int as c from workflow_side_effects where workflow_id = $1 group by step_name",
      [started.workflow_id],
    );
    expect(sideEffectsFinal.rows.find((r) => r.step_name === "phase_1")?.c).toBe(1);
    expect(sideEffectsFinal.rows.find((r) => r.step_name === "phase_2")?.c).toBe(1);

    // C3_13: DB-only reconstruction test
    const timelineData = await fetchJson<{ nodes: any[]; edges: any[] }>(
      `${apiBaseUrl}/wf/${started.workflow_id}/timeline`,
    );
    // Ensure nodes map to the function_ids we found in operation_outputs
    const nodeFunctionIds = timelineData.nodes
      .map((n: any) => {
        const parts = n.id.split(":");
        return Number.parseInt(parts[parts.length - 1], 10);
      })
      .sort((a, b) => a - b);

    expect(nodeFunctionIds).toEqual(outputs.rows.map((r) => r.function_id));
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

    let lastError: any;
    for (let i = 0; i < 30; i += 1) {
      try {
        await s3.send(new CreateBucketCommand({ Bucket: bucket })).catch((e) => {
          if (e.name !== "BucketAlreadyOwnedByYou" && e.name !== "BucketAlreadyExists") {
            console.error("CreateBucket error:", e);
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
      } catch (err) {
        lastError = err;
        console.error(`S3 attempt ${i} failed:`, err);
        await sleep(1000);
      }
    }
    throw lastError;
  });
});
