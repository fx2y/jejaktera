import { execSync } from "node:child_process";
import { startApp, stopApp } from "../../../apps/api/src/app.js";

export interface StartWorkflowPayload {
  receipt_id: string;
  delay_ms?: number;
  workflow_id?: string;
  queue_name?: string;
  enqueue_options?: {
    deduplication_id?: string;
    priority?: number;
    partition_key?: string;
  };
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const clearPortListeners = (port: string): void => {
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

export const fetchJson = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`request failed ${response.status}: ${await response.text()}`);
  }
  return (await response.json()) as T;
};

export const fetchTimelineStatus = async (
  apiBaseUrl: string,
  workflowId: string,
): Promise<string | null> => {
  const response = await fetch(`${apiBaseUrl}/wf/${workflowId}/timeline`);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`timeline request failed ${response.status}: ${await response.text()}`);
  }
  const payload = (await response.json()) as { status: string };
  return payload.status;
};

export const startKernelApp = async (apiBaseUrl: string): Promise<void> => {
  const apiPort = new URL(apiBaseUrl).port || "80";
  clearPortListeners(apiPort);
  await startApp();
};

export const stopKernelApp = async (apiBaseUrl: string): Promise<void> => {
  const apiPort = new URL(apiBaseUrl).port || "80";
  await stopApp();
  clearPortListeners(apiPort);
};

export const waitForWorkflowSuccess = async (
  apiBaseUrl: string,
  workflowId: string,
  attempts = 60,
  intervalMs = 500,
): Promise<void> => {
  for (let i = 0; i < attempts; i += 1) {
    const status = await fetchTimelineStatus(apiBaseUrl, workflowId);
    if (status === "SUCCESS") return;
    await sleep(intervalMs);
  }
  throw new Error(`workflow did not complete: ${workflowId}`);
};

export const seedCompletedWorkflow = async (
  apiBaseUrl: string,
  payload: StartWorkflowPayload,
): Promise<string> => {
  const started = await fetchJson<{ workflow_id: string }>(`${apiBaseUrl}/wf/ingest`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  await waitForWorkflowSuccess(apiBaseUrl, started.workflow_id);
  return started.workflow_id;
};
