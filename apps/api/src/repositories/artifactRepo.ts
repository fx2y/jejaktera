import { createHash } from "node:crypto";
import { getAppPool } from "../db/pools.js";
import { requireProvenance, toInt, toNullableInt } from "./repoUtils.js";

export interface ArtifactRow {
  id: number;
  receipt_id: string;
  receipts_blob_hash: string;
}

export const upsertArtifact = async (receiptId: string): Promise<ArtifactRow> => {
  const receiptsBlobHash = createHash("sha256").update(receiptId).digest("hex");
  const result = await getAppPool().query<ArtifactRow>(
    `insert into artifact_legacy (receipt_id, receipts_blob_hash)
     values ($1, $2)
     on conflict (receipt_id)
       do update set receipts_blob_hash = excluded.receipts_blob_hash
     returning id, receipt_id, receipts_blob_hash`,
    [receiptId, receiptsBlobHash],
  );

  const row = result.rows[0];
  if (!row) {
    throw new Error("artifact upsert produced no row");
  }
  return {
    ...row,
    id: toInt(row.id),
  };
};

export interface ArtifactV2Row {
  id: number;
  receipt_id: string;
  type: string;
  title: string;
  root_sha256: string;
  scope: "priv" | "team" | "org";
  owner_id: string;
  wf_uuid: string;
  function_id: number;
  doc_id?: number | null;
  root_deriv_id?: number | null;
}

export const createArtifact = async (artifact: Omit<ArtifactV2Row, "id">): Promise<number> => {
  await requireProvenance(artifact.wf_uuid, artifact.function_id, {
    allowPendingStep: true,
    pendingFunctionId: artifact.function_id,
  });

  const result = await getAppPool().query<{ id: string | number }>(
    `insert into artifact (receipt_id, type, title, root_sha256, scope, owner_id, wf_uuid, function_id, doc_id, root_deriv_id)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     on conflict (wf_uuid, function_id) do nothing
     returning id`,
    [
      artifact.receipt_id,
      artifact.type,
      artifact.title,
      artifact.root_sha256,
      artifact.scope,
      artifact.owner_id,
      artifact.wf_uuid,
      artifact.function_id,
      artifact.doc_id ?? null,
      artifact.root_deriv_id ?? null,
    ],
  );

  const row = result.rows[0];
  if (row) return toInt(row.id);

  const existing = await getAppPool().query<{
    id: string | number;
    receipt_id: string;
    type: string;
    title: string;
    root_sha256: string;
    scope: "priv" | "team" | "org";
    owner_id: string;
    doc_id: string | number | null;
    root_deriv_id: string | number | null;
  }>(
    `select id, receipt_id, type, title, root_sha256, scope, owner_id, doc_id, root_deriv_id
       from artifact
      where wf_uuid = $1 and function_id = $2`,
    [artifact.wf_uuid, artifact.function_id],
  );
  const existingRow = existing.rows[0];
  if (!existingRow) throw new Error("Failed to create artifact");
  if (
    existingRow.receipt_id !== artifact.receipt_id ||
    existingRow.type !== artifact.type ||
    existingRow.title !== artifact.title ||
    existingRow.root_sha256 !== artifact.root_sha256 ||
    existingRow.scope !== artifact.scope ||
    existingRow.owner_id !== artifact.owner_id ||
    toNullableInt(existingRow.doc_id) !== toNullableInt(artifact.doc_id ?? null) ||
    toNullableInt(existingRow.root_deriv_id) !== toNullableInt(artifact.root_deriv_id ?? null)
  ) {
    throw new Error("artifact conflict on existing wf_uuid/function_id");
  }
  return toInt(existingRow.id);
};

export const getArtifactById = async (
  id: number,
): Promise<(Partial<ArtifactV2Row> & { id: number; receipts_blob_hash?: string }) | null> => {
  const result = await getAppPool().query<{
    id: number | string;
    receipt_id: string;
    type: string;
    title: string;
    root_sha256: string;
    scope: "priv" | "team" | "org";
    owner_id: string;
    wf_uuid: string;
    function_id: number | string;
    doc_id: number | string | null;
    root_deriv_id: number | string | null;
  }>(
    `select id, receipt_id, type, title, root_sha256, scope, owner_id, wf_uuid, function_id, doc_id, root_deriv_id
       from artifact
      where id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (row) {
    return {
      id: toInt(row.id),
      receipt_id: row.receipt_id,
      type: row.type,
      title: row.title,
      root_sha256: row.root_sha256,
      scope: row.scope,
      owner_id: row.owner_id,
      wf_uuid: row.wf_uuid,
      function_id: toInt(row.function_id),
      doc_id: toNullableInt(row.doc_id),
      root_deriv_id: toNullableInt(row.root_deriv_id),
    };
  }

  const legacyResult = await getAppPool().query<ArtifactRow>(
    `select id, receipt_id, receipts_blob_hash
       from artifact_legacy
      where id = $1`,
    [id],
  );
  if (!legacyResult.rowCount || !legacyResult.rows[0]) return null;
  const legacyRow = legacyResult.rows[0];
  return {
    id: toInt(legacyRow.id),
    receipt_id: legacyRow.receipt_id,
    receipts_blob_hash: legacyRow.receipts_blob_hash,
    root_sha256: legacyRow.receipts_blob_hash, // Map legacy hash to root_sha256 for DTO
  };
};
