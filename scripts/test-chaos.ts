import { execSync, spawn, spawnSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { Pool } from "pg";

const apiBaseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:18081";
const databaseUrl =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/jejaktera";
const sysDbUrl =
  process.env.DBOS_SYSTEM_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/dbos_sys";
const workflowId = `chaos-${Date.now()}`;

const appPool = new Pool({ connectionString: databaseUrl });
const sysPool = new Pool({ connectionString: sysDbUrl });
const apiPort = new URL(apiBaseUrl).port || "80";

function startApi() {
  return spawn("mise", ["run", "api:start"], {
    stdio: "ignore",
    env: process.env,
  });
}

function killProcessTree(pid: number | undefined): void {
  if (!pid) return;
  if (pid === process.pid || pid === process.ppid) return;
  spawnSync("pkill", ["-P", String(pid)], { stdio: "ignore" });
  try {
    process.kill(pid, "SIGTERM");
  } catch {}
}

function clearPortListeners(port: string): void {
  const raw = execSync(`lsof -ti :${port} || true`, { encoding: "utf8" }).trim();
  if (!raw) return;
  for (const line of raw.split("\n")) {
    const pid = Number.parseInt(line, 10);
    if (!Number.isNaN(pid)) {
      killProcessTree(pid);
    }
  }
}

async function waitForHealth(timeoutMs = 60_000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${apiBaseUrl}/healthz`);
      if (res.ok) return;
    } catch {}
    await sleep(500);
  }
  throw new Error("api health check timeout");
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`request failed ${res.status}: ${await res.text()}`);
  }
  return (await res.json()) as T;
}

async function fetchTimelineStatus(id: string): Promise<string | null> {
  const response = await fetch(`${apiBaseUrl}/wf/${id}/timeline`);
  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`timeline request failed ${response.status}: ${await response.text()}`);
  }
  const payload = (await response.json()) as { status: string };
  return payload.status;
}

async function pollWorkflowSuccess(id: string): Promise<void> {
  for (let i = 0; i < 120; i += 1) {
    const status = await fetchTimelineStatus(id);
    if (status === "SUCCESS") return;
    await sleep(1000);
  }
  throw new Error("workflow did not reach SUCCESS");
}

const main = async (): Promise<void> => {
  console.log(`chaos:start workflowId=${workflowId}`);
  clearPortListeners(apiPort);
  const api = startApi();
  try {
    console.log(`chaos:api pid=${api.pid}`);
    await waitForHealth();
    console.log("chaos:api healthy");

    await fetchJson<{ workflow_id: string }>(`${apiBaseUrl}/wf/ingest`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        receipt_id: "chaos-receipt",
        delay_ms: 6000,
        workflow_id: workflowId,
      }),
    });

    await sleep(1500);
    console.log("chaos:killing first api");
    api.kill("SIGKILL");

    const apiRecovered = startApi();
    console.log(`chaos:api recovered pid=${apiRecovered.pid}`);
    await waitForHealth();
    console.log("chaos:api recovered healthy");
    await pollWorkflowSuccess(workflowId);
    console.log("chaos:workflow success");
    killProcessTree(apiRecovered.pid);

    const sideEffects = await appPool.query(
      `select step_name, count(*)::int as count
         from workflow_side_effects
        where workflow_id = $1
        group by step_name
        order by step_name`,
      [workflowId],
    );

    if (sideEffects.rows.length !== 2 || sideEffects.rows.some((row) => row.count !== 1)) {
      throw new Error(`side effect idempotence failed: ${JSON.stringify(sideEffects.rows)}`);
    }

    const outputs = await sysPool.query<{
      function_id: number;
      function_name: string;
    }>(
      `select function_id, function_name
         from dbos.operation_outputs
        where workflow_uuid = $1
        order by function_id asc`,
      [workflowId],
    );

    const ids = outputs.rows.map((row) => row.function_id);
    const idsAreContiguous = ids.every((id, index) => {
      if (index === 0) return true;
      return id === ids[index - 1] + 1;
    });

    if (!idsAreContiguous) {
      throw new Error(`function_id sequence has gaps: ${JSON.stringify(outputs.rows)}`);
    }

    const userStepNames = outputs.rows
      .filter((row) => !row.function_name.toLowerCase().startsWith("dbos."))
      .map((row) => row.function_name);

    const expectedUserStepNames = [
      "put_blob",
      "write_derivation",
      "create_artifact",
      "write_receipt_bundle",
      "record_side_effect_phase_1",
      "record_side_effect_phase_2",
      "probe_no_retry_http",
    ];

    if (JSON.stringify(userStepNames) !== JSON.stringify(expectedUserStepNames)) {
      throw new Error(
        `workflow user-step sequence mismatch expected=${JSON.stringify(expectedUserStepNames)} actual=${JSON.stringify(userStepNames)}`,
      );
    }

    const duplicates = await sysPool.query(
      `select function_id, count(*)::int as count
         from dbos.operation_outputs
        where workflow_uuid = $1
        group by function_id
        having count(*) > 1`,
      [workflowId],
    );

    if (duplicates.rowCount !== 0) {
      throw new Error(`duplicate function_id detected: ${JSON.stringify(duplicates.rows)}`);
    }

    // Provenance check: every row in metadata tables must have a corresponding dbos.operation_outputs entry
    const provenanceCheck = await appPool.query<{
      table_name: string;
      wf_uuid: string;
      function_id: number;
    }>(
      `select 'artifact' as table_name, wf_uuid, function_id from artifact where wf_uuid = $1
       union all
       select 'blob_ref' as table_name, wf_uuid, function_id from blob_ref where wf_uuid = $1
       union all
       select 'receipt_bundle' as table_name, wf_uuid, function_id from receipt_bundle where wf_uuid = $1
       union all
       select 'derivation' as table_name, wf_uuid, function_id from derivation where wf_uuid = $1`,
      [workflowId],
    );

    for (const row of provenanceCheck.rows) {
      const op = await sysPool.query(
        "select 1 from dbos.operation_outputs where workflow_uuid = $1 and function_id = $2",
        [row.wf_uuid, row.function_id],
      );
      if (op.rowCount !== 1) {
        throw new Error(
          `provenance failed for ${row.table_name}: no operation_output for ${row.wf_uuid}:${row.function_id}`,
        );
      }
    }

    const wfRows = await sysPool.query(
      `select status
         from dbos.workflow_status
        where workflow_uuid = $1
        order by created_at desc
        limit 1`,
      [workflowId],
    );

    if (wfRows.rowCount !== 1 || wfRows.rows[0]?.status !== "SUCCESS") {
      throw new Error(`workflow status invariant failed: ${JSON.stringify(wfRows.rows)}`);
    }

    console.log("chaos test passed");
  } finally {
    console.log("chaos:cleanup");
    killProcessTree(api.pid);
    clearPortListeners(apiPort);
    await appPool.end();
    await sysPool.end();
  }
};

void main();
