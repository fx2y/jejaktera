import { getAppPool } from "../db/pools.js";
import { requireProvenance, toInt, toNullableInt } from "./repoUtils.js";

export interface DocRow {
  doc_id: number;
  tenant_id: string;
  source_sha256: string;
  filename: string;
  wf_uuid: string;
  function_id: number;
  ingested_at: Date;
}

export const createDoc = async (doc: Omit<DocRow, "doc_id" | "ingested_at">): Promise<number> => {
  await requireProvenance(doc.wf_uuid, doc.function_id, {
    allowPendingStep: true,
    pendingFunctionId: doc.function_id,
  });

  const result = await getAppPool().query<{ doc_id: string | number }>(
    `insert into doc (tenant_id, source_sha256, filename, wf_uuid, function_id)
     values ($1, $2, $3, $4, $5)
     on conflict (wf_uuid, function_id) do nothing
     returning doc_id`,
    [doc.tenant_id, doc.source_sha256, doc.filename, doc.wf_uuid, doc.function_id],
  );

  const row = result.rows[0];
  if (row) return toInt(row.doc_id);

  const existing = await getAppPool().query<{
    doc_id: string | number;
    tenant_id: string;
    source_sha256: string;
    filename: string;
  }>(
    "select doc_id, tenant_id, source_sha256, filename from doc where wf_uuid = $1 and function_id = $2",
    [doc.wf_uuid, doc.function_id],
  );
  const existingRow = existing.rows[0];
  if (!existingRow) throw new Error("Failed to create doc");

  if (
    existingRow.tenant_id !== doc.tenant_id ||
    existingRow.source_sha256 !== doc.source_sha256 ||
    existingRow.filename !== doc.filename
  ) {
    throw new Error("doc conflict on existing wf_uuid/function_id");
  }

  return toInt(existingRow.doc_id);
};

export const getDocById = async (docId: number): Promise<DocRow | null> => {
  const result = await getAppPool().query<DocRow>(
    "select doc_id, tenant_id, source_sha256, filename, ingested_at from doc where doc_id = $1",
    [docId],
  );
  return result.rows[0] || null;
};
