import { createHash } from "node:crypto";
import { getAppPool } from "../db/pools.js";

export interface ArtifactRow {
  id: number;
  receipt_id: string;
  receipts_blob_hash: string;
}

export const upsertArtifact = async (receiptId: string): Promise<ArtifactRow> => {
  const receiptsBlobHash = createHash("sha256").update(receiptId).digest("hex");
  const result = await getAppPool().query<ArtifactRow>(
    `insert into artifact (receipt_id, receipts_blob_hash)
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
    id: typeof row.id === "string" ? Number.parseInt(row.id, 10) : row.id,
  };
};

export const getArtifactById = async (id: number): Promise<ArtifactRow | null> => {
  const result = await getAppPool().query<ArtifactRow>(
    `select id, receipt_id, receipts_blob_hash
       from artifact
      where id = $1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    ...row,
    id: typeof row.id === "string" ? Number.parseInt(row.id, 10) : row.id,
  };
};
