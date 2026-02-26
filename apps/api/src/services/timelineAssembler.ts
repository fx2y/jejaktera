import type { WorkflowStepRow } from "../repositories/workflowReadRepo.js";

export interface TimelineNode {
  id: string;
  label: string;
  status: string;
  output?: any;
  error?: any;
  started_at_epoch_ms?: number | undefined;
  completed_at_epoch_ms?: number | undefined;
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
): TimelineGraph => {
  const nodes = steps.map((step) => ({
    id: `${workflowId}:${step.function_id}`,
    label: step.function_name,
    status: stepStatus(workflowStatus, step),
    output: step.output,
    error: step.error,
    started_at_epoch_ms: step.started_at_epoch_ms ?? undefined,
    completed_at_epoch_ms: step.completed_at_epoch_ms ?? undefined,
  }));

  const edges = steps.slice(1).map((step, index) => ({
    id: `e:${workflowId}:${index}`,
    source: `${workflowId}:${steps[index]?.function_id ?? 0}`,
    target: `${workflowId}:${step.function_id}`,
  }));

  return { nodes, edges };
};
