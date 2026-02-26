import { getAppPool } from "../db/pools.js";
import { requireProvenance, toInt } from "./repoUtils.js";

export interface DerivationRow {
  id: number;
  transform: string;
  params_sha: string;
  in_sha256: string[];
  out_sha256: string[];
  wf_uuid: string;
  function_id: number;
}

export const createDerivation = async (derivation: Omit<DerivationRow, "id">): Promise<number> => {
  await requireProvenance(derivation.wf_uuid, derivation.function_id, {
    allowPendingStep: true,
    pendingFunctionId: derivation.function_id,
  });

  try {
    const result = await getAppPool().query<{ id: string | number }>(
      `insert into derivation (transform, params_sha, in_sha256, out_sha256, wf_uuid, function_id)
       values ($1, $2, $3, $4, $5, $6)
       on conflict (wf_uuid, function_id) do nothing
       returning id`,
      [
        derivation.transform,
        derivation.params_sha,
        derivation.in_sha256,
        derivation.out_sha256,
        derivation.wf_uuid,
        derivation.function_id,
      ],
    );

    const row = result.rows[0];
    if (row) return toInt(row.id);
  } catch (err: any) {
    if (err.code !== "23505") throw err;
    // Fall through to query existing if it's a unique violation
  }

  const existing = await getAppPool().query<{
    id: string | number;
    transform: string;
    params_sha: string;
    in_sha256: string[];
    out_sha256: string[];
    wf_uuid: string;
    function_id: number | string;
  }>(
    `select id, transform, params_sha, in_sha256, out_sha256, wf_uuid, function_id
       from derivation
      where (wf_uuid = $1 and function_id = $2)
         or (transform = $3 and params_sha = $4 and in_sha256 = $5)`,
    [
      derivation.wf_uuid,
      derivation.function_id,
      derivation.transform,
      derivation.params_sha,
      derivation.in_sha256,
    ],
  );
  const existingRow = existing.rows[0];
  if (!existingRow) throw new Error("Failed to create derivation");
  if (
    existingRow.transform !== derivation.transform ||
    existingRow.params_sha !== derivation.params_sha ||
    JSON.stringify(existingRow.in_sha256) !== JSON.stringify(derivation.in_sha256) ||
    JSON.stringify(existingRow.out_sha256) !== JSON.stringify(derivation.out_sha256)
  ) {
    throw new Error("derivation conflict on existing wf_uuid/function_id");
  }
  return toInt(existingRow.id);
};
