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
  await requireProvenance(bundle.wf_uuid, bundle.function_id);

  const result = await getAppPool().query<{ id: string | number }>(
    `insert into receipt_bundle (kind, blob_sha256, wf_uuid, function_id)
     values ($1, $2, $3, $4)
     returning id`,
    [bundle.kind, bundle.blob_sha256, bundle.wf_uuid, bundle.function_id],
  );

  const row = result.rows[0];
  if (!row) throw new Error("Failed to write receipt bundle");
  return toInt(row.id);
};
