import { getAppPool } from "../db/pools.js";
import { requireProvenance, toInt } from "./repoUtils.js";

export interface ReceiptBundleRow {
  id: number;
  kind: string;
  blob_sha256: string;
  wf_uuid: string;
  function_id: number;
}

export const writeReceiptBundle = async (bundle: Omit<ReceiptBundleRow, "id">): Promise<number> => {
  await requireProvenance(bundle.wf_uuid, bundle.function_id, {
    allowPendingStep: true,
    pendingFunctionId: bundle.function_id,
  });

  const result = await getAppPool().query<{ id: string | number }>(
    `insert into receipt_bundle (kind, blob_sha256, wf_uuid, function_id)
     values ($1, $2, $3, $4)
     on conflict (wf_uuid, function_id) do nothing
     returning id`,
    [bundle.kind, bundle.blob_sha256, bundle.wf_uuid, bundle.function_id],
  );

  const row = result.rows[0];
  if (row) return toInt(row.id);

  const existing = await getAppPool().query<{
    id: string | number;
    kind: string;
    blob_sha256: string;
  }>(
    `select id, kind, blob_sha256
       from receipt_bundle
      where wf_uuid = $1 and function_id = $2`,
    [bundle.wf_uuid, bundle.function_id],
  );
  const existingRow = existing.rows[0];
  if (!existingRow) throw new Error("Failed to write receipt bundle");
  if (existingRow.kind !== bundle.kind || existingRow.blob_sha256 !== bundle.blob_sha256) {
    throw new Error("receipt bundle conflict on existing wf_uuid/function_id");
  }
  return toInt(existingRow.id);
};
