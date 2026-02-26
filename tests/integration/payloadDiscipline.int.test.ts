import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { seedCompletedWorkflow, startKernelApp, stopKernelApp } from "./helpers/workflowHarness.js";

const apiBaseUrl = process.env.API_BASE_URL ?? "http://127.0.0.1:18081";
const sysDbUrl =
  process.env.DBOS_SYSTEM_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/dbos_sys";
const sysPool = new Pool({ connectionString: sysDbUrl });

let seededWorkflowId = "";

describe("payload discipline", () => {
  beforeAll(async () => {
    await startKernelApp(apiBaseUrl);
    seededWorkflowId = await seedCompletedWorkflow(apiBaseUrl, {
      receipt_id: `payload-proof-${Date.now()}`,
      delay_ms: 100,
      workflow_id: `wf-payload-proof-${Date.now()}`,
    });
  });

  afterAll(async () => {
    await stopKernelApp(apiBaseUrl);
    await sysPool.end();
  });

  it("fails loud unless a real workflow has pointer-sized operation outputs", async () => {
    const rows = await sysPool.query<{ function_name: string; size: number }>(
      `select function_name, length(coalesce(output::text, 'null'))::int as size
         from dbos.operation_outputs
        where workflow_uuid = $1
        order by function_id asc`,
      [seededWorkflowId],
    );

    expect(rows.rowCount, "expected at least one workflow output row").toBeGreaterThan(0);
    for (const row of rows.rows) {
      expect(
        row.size,
        `Step ${row.function_name} output is too large: ${row.size} bytes`,
      ).toBeLessThanOrEqual(1024);
    }
  });
});
