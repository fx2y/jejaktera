import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execSync } from "node:child_process";
import { ReceiptsResSchema } from "@jejaktera/shared";
import { startApp, stopApp } from "../apps/api/src/app.js";

interface ReceiptsGoldenFixture {
  cites: unknown[];
  excerpts: unknown[];
  checks: unknown[];
  bundle_kinds: string[];
}

const apiBaseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:18081";

const sleep = (ms: number): Promise<void> => new Promise((resolveFn) => setTimeout(resolveFn, ms));

const clearPortListeners = (port: string): void => {
  const raw = execSync(`lsof -ti :${port} || true`, { encoding: "utf8" }).trim();
  if (!raw) return;
  for (const line of raw.split("\n")) {
    const pid = Number.parseInt(line, 10);
    if (Number.isNaN(pid) || pid === process.pid || pid === process.ppid) continue;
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

const waitForSuccess = async (workflowId: string): Promise<void> => {
  for (let i = 0; i < 60; i += 1) {
    const response = await fetch(`${apiBaseUrl}/wf/${workflowId}/timeline`);
    if (response.status === 404) {
      await sleep(250);
      continue;
    }
    if (!response.ok) {
      throw new Error(`timeline request failed ${response.status}: ${await response.text()}`);
    }
    const payload = (await response.json()) as { status: string };
    if (payload.status === "SUCCESS") return;
    await sleep(250);
  }
  throw new Error(`workflow did not reach SUCCESS: ${workflowId}`);
};

const assertSha256Hex = (value: string): void => {
  if (!/^[a-f0-9]{64}$/i.test(value)) {
    throw new Error(`expected sha256 hex, got: ${value}`);
  }
};

const main = async (): Promise<void> => {
  const fixturePath = resolve("fixtures/receipts/golden.api-shape.json");
  const fixtureRaw = await readFile(fixturePath, "utf8");
  const fixture = JSON.parse(fixtureRaw) as ReceiptsGoldenFixture;
  const apiPort = new URL(apiBaseUrl).port || "80";

  clearPortListeners(apiPort);
  await startApp();

  try {
    const started = await fetchJson<{ workflow_id: string }>(`${apiBaseUrl}/wf/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        receipt_id: "receipts-golden",
        delay_ms: 100,
        workflow_id: `wf-receipts-golden-${Date.now()}`,
      }),
    });

    await waitForSuccess(started.workflow_id);
    const receiptsRaw = await fetchJson<unknown>(
      `${apiBaseUrl}/wf/${started.workflow_id}/receipts`,
    );
    const receipts = ReceiptsResSchema.parse(receiptsRaw);

    if (JSON.stringify(receipts.cites) !== JSON.stringify(fixture.cites)) {
      throw new Error("receipts gate failed: cites drift");
    }
    if (JSON.stringify(receipts.excerpts) !== JSON.stringify(fixture.excerpts)) {
      throw new Error("receipts gate failed: excerpts drift");
    }
    if (JSON.stringify(receipts.checks) !== JSON.stringify(fixture.checks)) {
      throw new Error("receipts gate failed: checks drift");
    }

    const bundleKinds = (receipts.bundles ?? []).map((bundle) => bundle.kind);
    if (JSON.stringify(bundleKinds) !== JSON.stringify(fixture.bundle_kinds)) {
      throw new Error("receipts gate failed: bundle kind drift");
    }

    for (const bundle of receipts.bundles ?? []) {
      if (bundle.wf_uuid !== started.workflow_id) {
        throw new Error(`receipts gate failed: wrong wf_uuid on bundle ${bundle.id}`);
      }
      if (!Number.isInteger(bundle.function_id) || bundle.function_id < 0) {
        throw new Error(`receipts gate failed: invalid function_id on bundle ${bundle.id}`);
      }
      assertSha256Hex(bundle.blob_sha256);
    }
  } finally {
    await stopApp();
    clearPortListeners(apiPort);
  }

  console.log("receipts gate passed");
};

void main();
