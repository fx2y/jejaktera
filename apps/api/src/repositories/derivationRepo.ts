import { getAppPool } from "../db/pools.js";
import { toInt } from "./repoUtils.js";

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
  const result = await getAppPool().query<{ id: string | number }>(
    `insert into derivation (transform, params_sha, in_sha256, out_sha256, wf_uuid, function_id)
     values ($1, $2, $3, $4, $5, $6)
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
  if (!row) throw new Error("Failed to create derivation");
  return toInt(row.id);
};
