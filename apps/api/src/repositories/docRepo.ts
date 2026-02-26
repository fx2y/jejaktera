import { getAppPool } from "../db/pools.js";
import { toInt } from "./repoUtils.js";

export interface DocRow {
  doc_id: number;
  tenant_id: string;
  source_sha256: string;
  filename: string;
  ingested_at: Date;
}

export const createDoc = async (doc: Omit<DocRow, "doc_id" | "ingested_at">): Promise<number> => {
  const result = await getAppPool().query<{ doc_id: string | number }>(
    `insert into doc (tenant_id, source_sha256, filename)
     values ($1, $2, $3)
     on conflict do nothing
     returning doc_id`,
    [doc.tenant_id, doc.source_sha256, doc.filename],
  );

  const row = result.rows[0];
  if (row) return toInt(row.doc_id);

  const existing = await getAppPool().query<{ doc_id: string | number }>(
    "select doc_id from doc where tenant_id = $1 and source_sha256 = $2 and filename = $3",
    [doc.tenant_id, doc.source_sha256, doc.filename],
  );
  const existingRow = existing.rows[0];
  if (!existingRow) throw new Error("Failed to create doc");
  return toInt(existingRow.doc_id);
};

export const getDocById = async (docId: number): Promise<DocRow | null> => {
  const result = await getAppPool().query<DocRow>(
    "select doc_id, tenant_id, source_sha256, filename, ingested_at from doc where doc_id = $1",
    [docId],
  );
  return result.rows[0] || null;
};
