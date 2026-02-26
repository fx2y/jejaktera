import { getSystemPool } from "../db/pools.js";

export const toInt = (value: number | string): number => {
  if (typeof value === "number") return value;
  return Number.parseInt(value, 10);
};

export const toNullableInt = (value: number | string | null): number | null => {
  if (value === null) return null;
  if (typeof value === "number") return value;
  return Number.parseInt(value, 10);
};

interface ProvenanceCheckOptions {
  allowPendingStep?: boolean;
  pendingFunctionId?: number;
}

/**
 * Ensures a corresponding DBOS provenance row exists in the system database.
 * Throws if the row is missing, effectively failing the metadata write loud.
 */
export const requireProvenance = async (
  wfUuid: string,
  functionId: number,
  options: ProvenanceCheckOptions = {},
): Promise<void> => {
  const committed = await getSystemPool().query(
    "select 1 from dbos.operation_outputs where workflow_uuid = $1 and function_id = $2 limit 1",
    [wfUuid, functionId],
  );
  if (committed.rowCount === 1) return;

  if (!options.allowPendingStep) {
    throw new Error(
      `missing committed dbos provenance: wf_uuid=${wfUuid}, function_id=${functionId}`,
    );
  }

  if (options.pendingFunctionId !== functionId) {
    throw new Error(
      `invalid pending provenance fallback: wf_uuid=${wfUuid}, function_id=${functionId}`,
    );
  }

  const pending = await getSystemPool().query(
    "select 1 from dbos.workflow_status where workflow_uuid = $1 limit 1",
    [wfUuid],
  );
  if (pending.rowCount !== 1) {
    throw new Error(
      `missing pending dbos provenance: wf_uuid=${wfUuid}, function_id=${functionId}`,
    );
  }
};
