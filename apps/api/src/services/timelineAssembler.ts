import type { WorkflowStepRow } from "../repositories/workflowReadRepo.js";

export interface TimelineNode {
  id: string;
  label: string;
  status: string;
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
  }));

  const edges = steps.slice(1).map((step, index) => ({
    id: `e:${workflowId}:${index}`,
    source: `${workflowId}:${steps[index]?.function_id ?? 0}`,
    target: `${workflowId}:${step.function_id}`,
  }));

  return { nodes, edges };
};
