import { getSystemPool } from "../db/pools.js";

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

const toInt = (value: number | string): number => {
  if (typeof value === "number") return value;
  return Number.parseInt(value, 10);
};

const toNullableInt = (value: number | string | null): number | null => {
  if (value === null) return null;
  if (typeof value === "number") return value;
  return Number.parseInt(value, 10);
};

export const listWorkflowSteps = async (workflowId: string): Promise<WorkflowStepRow[]> => {
  const result = await getSystemPool().query<OperationOutputDbRow>(
    `select function_id,function_name,output,error,started_at_epoch_ms,completed_at_epoch_ms,child_workflow_id
       from dbos.operation_outputs
      where workflow_uuid = $1
      order by function_id`,
    [workflowId],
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
