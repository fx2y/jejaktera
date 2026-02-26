const readWorkflowIdField = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
};

export const extractWorkflowId = (payload: unknown): string | null => {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  return (
    readWorkflowIdField(record.workflow_id) ??
    readWorkflowIdField(record.workflow_uuid) ??
    readWorkflowIdField(record.workflowid)
  );
};
