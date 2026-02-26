import type { Node, Edge } from "reactflow";
import type { TimelineNode, TimelineRes } from "@jejaktera/shared";

export interface FlowNodeData {
  label: string;
  status: string;
  output?: unknown;
  error?: unknown;
  started_at_epoch_ms?: number | null | undefined;
  completed_at_epoch_ms?: number | null | undefined;
  child_workflow_id?: string | null;
  attachments?: TimelineNode["attachments"];
}

export const transformTimelineToFlow = (
  payload: Pick<TimelineRes, "nodes" | "edges">,
): { nodes: Node<FlowNodeData>[]; edges: Edge[] } => {
  const nodes: Node<FlowNodeData>[] = (payload.nodes || []).map((n) => {
    const isDone = n.status === "completed" || n.status === "DONE";
    const isError = n.status === "failed" || n.status === "ERROR";

    const data: FlowNodeData = {
      label: n.label,
      status: n.status,
      output: n.output,
      error: n.error,
      started_at_epoch_ms: n.started_at_epoch_ms,
      completed_at_epoch_ms: n.completed_at_epoch_ms,
      attachments: n.attachments,
    };

    return {
      id: n.id,
      data,
      position: { x: 0, y: 0 },
      className: `wf-node ${isDone ? "wf-node-done" : isError ? "wf-node-error" : ""}`,
    };
  });

  const edges: Edge[] = (payload.edges || []).map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    animated: true,
  }));

  return { nodes, edges };
};
