import type { WorkflowStepRow, AttachmentPointer } from "../repositories/workflowReadRepo.js";

export interface TimelineNode {
  id: string;
  label: string;
  status: string;
  output?: unknown | undefined;
  error?: unknown | undefined;
  started_at_epoch_ms?: number | undefined;
  completed_at_epoch_ms?: number | undefined;
  attachments?: { type: "artifact" | "derivation" | "receipt"; id: string | number }[] | undefined;
}

export interface TimelineEdge {
  id: string;
  source: string;
  target: string;
}

export interface TimelineGraph {
  nodes: TimelineNode[];
  edges: TimelineEdge[];
}

const stepStatus = (workflowStatus: string, step: WorkflowStepRow): string => {
  if (step.error !== null) return "ERROR";
  if (step.completed_at_epoch_ms !== null) return "DONE";
  if (step.started_at_epoch_ms !== null) return "RUNNING";
  if (workflowStatus === "SUCCESS") return "DONE";
  return "RUNNING";
};

export const buildTimelineGraph = (
  workflowId: string,
  workflowStatus: string,
  steps: WorkflowStepRow[],
  attachments: AttachmentPointer[] = [],
): TimelineGraph => {
  const nodes = steps.map((step) => {
    const nodeAttachments = attachments
      .filter((a) => a.function_id === step.function_id)
      .map((a) => ({ type: a.type, id: a.id }));

    return {
      id: `${workflowId}:${step.function_id}`,
      label: step.function_name,
      status: stepStatus(workflowStatus, step),
      output: step.output,
      error: step.error,
      started_at_epoch_ms: step.started_at_epoch_ms ?? undefined,
      completed_at_epoch_ms: step.completed_at_epoch_ms ?? undefined,
      attachments: nodeAttachments.length > 0 ? nodeAttachments : undefined,
    };
  });

  const edges: TimelineEdge[] = [];

  // Sequential edges
  for (let i = 0; i < steps.length - 1; i++) {
    edges.push({
      id: `e:${workflowId}:seq:${i}`,
      source: `${workflowId}:${steps[i]?.function_id}`,
      target: `${workflowId}:${steps[i + 1]?.function_id}`,
    });
  }

  // Child workflow edges
  for (const step of steps) {
    if (step.child_workflow_id) {
      edges.push({
        id: `e:${workflowId}:child:${step.function_id}`,
        source: `${workflowId}:${step.function_id}`,
        target: `${step.child_workflow_id}:0`, // Assuming child start is always function_id 0
      });
    }
  }

  return { nodes, edges };
};
