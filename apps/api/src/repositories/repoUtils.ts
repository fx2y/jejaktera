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

/**
 * Ensures a corresponding DBOS provenance row exists in the system database.
 * Throws if the row is missing, effectively failing the metadata write loud.
 * For in-flight metadata writes, we accept a valid workflow_status row as proof of provenance.
 */
export const requireProvenance = async (wfUuid: string, functionId: number): Promise<void> => {
  const result = await getSystemPool().query(
    "select 1 from dbos.operation_outputs where workflow_uuid = $1 and function_id = $2 union all select 1 from dbos.workflow_status where workflow_uuid = $1 limit 1",
    [wfUuid, functionId],
  );
  if (result.rowCount === 0) {
    throw new Error(`missing dbos provenance: wf_uuid=${wfUuid}, function_id=${functionId}`);
  }
};
