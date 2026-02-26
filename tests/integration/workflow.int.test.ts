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

  it("runs workflow, stores idempotent side effects, and exposes timeline", async () => {
    const started = await fetchJson<{ workflowId: string }>(`${apiBaseUrl}/api/workflows/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ receiptId: `int-${Date.now()}`, delayMs: 250 }),
    });

    let done = false;
    for (let i = 0; i < 60; i += 1) {
      const status = await fetchJson<{ status: string }>(
        `${apiBaseUrl}/api/workflows/${started.workflowId}`,
      );
      if (status.status === "SUCCESS") {
        done = true;
        break;
      }
      await sleep(500);
    }

    expect(done).toBe(true);

    const sideEffects = await appPool.query(
      "select count(*)::int as c from workflow_side_effects where workflow_id = $1",
      [started.workflowId],
    );
    expect(sideEffects.rows[0]?.c).toBe(2);

    const timeline = await fetchJson<{ items: unknown[] }>(`${apiBaseUrl}/api/timeline?limit=5`);
    expect(timeline.items.length).toBeGreaterThan(0);

    const outputs = await sysPool.query("select 1 from dbos.operation_outputs limit 1");
    expect(outputs.rowCount).toBe(1);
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

    await s3.send(new CreateBucketCommand({ Bucket: bucket })).catch(() => undefined);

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
  });
});
