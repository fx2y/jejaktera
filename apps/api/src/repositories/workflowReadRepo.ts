import { getSystemPool, getAppPool } from "../db/pools.js";
import { toInt, toNullableInt } from "./repoUtils.js";

const MAX_ROWS_PER_WORKFLOW = 512;

interface OperationOutputDbRow {
  function_id: number | string;
  function_name: string;
  output: unknown;
  error: unknown;
  started_at_epoch_ms: number | string | null;
  completed_at_epoch_ms: number | string | null;
  child_workflow_id: string | null;
}

export interface WorkflowStepRow {
  function_id: number;
  function_name: string;
  output: unknown;
  error: unknown;
  started_at_epoch_ms: number | null;
  completed_at_epoch_ms: number | null;
  child_workflow_id: string | null;
}

export const listWorkflowSteps = async (workflowId: string): Promise<WorkflowStepRow[]> => {
  const result = await getSystemPool().query<OperationOutputDbRow>(
    `select function_id,function_name,output,error,started_at_epoch_ms,completed_at_epoch_ms,child_workflow_id
       from dbos.operation_outputs
      where workflow_uuid = $1
      order by function_id asc
      limit $2`,
    [workflowId, MAX_ROWS_PER_WORKFLOW],
  );

  return result.rows.map((row) => ({
    function_id: toInt(row.function_id),
    function_name: row.function_name,
    output: row.output,
    error: row.error,
    started_at_epoch_ms: toNullableInt(row.started_at_epoch_ms),
    completed_at_epoch_ms: toNullableInt(row.completed_at_epoch_ms),
    child_workflow_id: row.child_workflow_id,
  }));
};

export interface AttachmentPointer {
  type: "artifact" | "derivation" | "receipt";
  id: string | number;
  function_id: number;
}

export const listAttachmentsForWorkflow = async (
  workflowId: string,
): Promise<AttachmentPointer[]> => {
  const attachments: AttachmentPointer[] = [];

  const [artifacts, derivations, receipts] = await Promise.all([
    getAppPool().query<{ id: string | number; function_id: string | number }>(
      `select id, function_id
         from artifact
        where wf_uuid = $1
        order by function_id asc, id asc
        limit $2`,
      [workflowId, MAX_ROWS_PER_WORKFLOW],
    ),
    getAppPool().query<{ id: string | number; function_id: string | number }>(
      `select id, function_id
         from derivation
        where wf_uuid = $1
        order by function_id asc, id asc
        limit $2`,
      [workflowId, MAX_ROWS_PER_WORKFLOW],
    ),
    getAppPool().query<{ id: string | number; function_id: string | number }>(
      `select id, function_id
         from receipt_bundle
        where wf_uuid = $1
        order by function_id asc, id asc
        limit $2`,
      [workflowId, MAX_ROWS_PER_WORKFLOW],
    ),
  ]);

  for (const row of artifacts.rows) {
    attachments.push({ type: "artifact", id: toInt(row.id), function_id: toInt(row.function_id) });
  }
  for (const row of derivations.rows) {
    attachments.push({
      type: "derivation",
      id: toInt(row.id),
      function_id: toInt(row.function_id),
    });
  }
  for (const row of receipts.rows) {
    attachments.push({ type: "receipt", id: toInt(row.id), function_id: toInt(row.function_id) });
  }

  return attachments.sort((a, b) => {
    if (a.function_id !== b.function_id) return a.function_id - b.function_id;
    if (a.type !== b.type) return a.type.localeCompare(b.type);
    return String(a.id).localeCompare(String(b.id));
  });
};

export const listReceiptBundlesForWorkflow = async (workflowId: string) => {
  const result = await getAppPool().query<{
    id: string | number;
    kind: string;
    blob_sha256: string;
    wf_uuid: string;
    function_id: string | number;
  }>(
    `select id, kind, blob_sha256, wf_uuid, function_id
       from receipt_bundle
      where wf_uuid = $1
      order by function_id asc, id asc
      limit $2`,
    [workflowId, MAX_ROWS_PER_WORKFLOW],
  );

  return result.rows.map((row) => ({
    id: toInt(row.id),
    kind: row.kind,
    blob_sha256: row.blob_sha256,
    wf_uuid: row.wf_uuid,
    function_id: toInt(row.function_id),
  }));
};

export interface WorkflowStatusRow {
  workflow_id: string;
  status: string;
  authenticated_user: string | null;
  assumed_role: string | null;
  workflow_class_name: string | null;
  workflow_config_name: string | null;
  created_at: number | null;
}

export const getWorkflowStatus = async (workflowId: string): Promise<WorkflowStatusRow | null> => {
  const result = await getSystemPool().query<{
    workflow_uuid: string;
    status: string;
    authenticated_user: string | null;
    assumed_role: string | null;
    class_name: string | null;
    config_name: string | null;
    created_at: string | number | null;
  }>(
    `select workflow_uuid,status,authenticated_user,assumed_role,class_name,config_name,created_at
       from dbos.workflow_status
      where workflow_uuid = $1
      order by created_at desc
      limit 1`,
    [workflowId],
  );

  if (result.rowCount === 0) return null;
  const row = result.rows[0];
  if (!row) return null;

  return {
    workflow_id: row.workflow_uuid,
    status: row.status,
    authenticated_user: row.authenticated_user,
    assumed_role: row.assumed_role,
    workflow_class_name: row.class_name,
    workflow_config_name: row.config_name,
    created_at: toNullableInt(row.created_at),
  };
};
