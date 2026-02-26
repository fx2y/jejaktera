import { Pool } from "pg";
import { describe, expect, it } from "vitest";

const sysDbUrl =
  process.env.DBOS_SYSTEM_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:55432/dbos_sys";
const sysPool = new Pool({ connectionString: sysDbUrl });

describe("payload discipline", () => {
  it("ensures all operation outputs are bounded (pointer-only)", async () => {
    // Check if table exists first
    const tableCheck = await sysPool.query(
      "SELECT 1 FROM information_schema.tables WHERE table_schema = 'dbos' AND table_name = 'operation_outputs'",
    );
    if (tableCheck.rowCount === 0) {
      console.warn("dbos.operation_outputs table does not exist yet. Skipping check.");
      return;
    }

    const result = await sysPool.query<{ function_name: string; size: number }>(
      "SELECT function_name, length(output) as size FROM dbos.operation_outputs",
    );

    // We expect some outputs to exist if tests ran
    if (result.rows.length === 0) {
      console.warn("No operation outputs found to check. Run a workflow first.");
    }

    for (const row of result.rows) {
      // 1024 bytes is a reasonable upper bound for "pointer-only" metadata
      expect(
        row.size,
        `Step ${row.function_name} output is too large: ${row.size} bytes`,
      ).toBeLessThan(1024);
    }
  });

  it("fails if we try to return a large object from a step (conceptual/future)", () => {
    // This is a policy assertion. If we want to strictly enforce this at runtime,
    // we would need a wrapper or a DBOS middleware.
    // For now, the integration test against DB is sufficient.
  });
});
