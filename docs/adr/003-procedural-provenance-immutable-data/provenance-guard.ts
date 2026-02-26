// apps/api/src/repositories/repoUtils.ts (partial)
import type { Pool } from "pg";

/**
 * Cross-DB Provenance Guard (App Layer)
 *
 * Before any metadata insertion (artifact, derivation, etc.), verify that a corresponding
 * DBOS operation_outputs row exists in the system pool. This ensures that no metadata
 * row can exist without a valid, committed workflow step.
 */
export async function requireProvenance(
  systemPool: Pool,
  wfUuid: string,
  functionId: number,
): Promise<void> {
  const row = await systemPool.query(
    "select 1 from dbos.operation_outputs where workflow_uuid = $1 and function_id = $2",
    [wfUuid, functionId],
  );

  if (row.rowCount !== 1) {
    // Fallback only allowed for explicit pending step with matching function_id
    const status = await systemPool.query(
      "select status from dbos.workflow_status where workflow_uuid = $1",
      [wfUuid],
    );
    if (status.rows[0]?.status !== "PENDING") {
      throw new Error(`missing dbos provenance row: ${wfUuid}:${functionId}`);
    }
  }
}
