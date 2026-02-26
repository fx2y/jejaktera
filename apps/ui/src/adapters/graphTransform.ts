import type { Node, Edge } from "reactflow";
import type { TimelineRes } from "@jejaktera/shared";

export interface FlowNodeData {
  label: string;
  status: string;
  output?: unknown;
  error?: unknown;
  started_at_epoch_ms?: number | null | undefined;
  completed_at_epoch_ms?: number | null | undefined;
  child_workflow_id?: string | null;
}

export const transformTimelineToFlow = (
  payload: Pick<TimelineRes, "nodes" | "edges">,
): { nodes: Node<FlowNodeData>[]; edges: Edge[] } => {
  const nodes: Node<FlowNodeData>[] = (payload.nodes || []).map((n) => {
    return {
      id: n.id,
      data: {
        label: n.label,
        status: n.status,
        output: n.output,
        error: n.error,
        started_at_epoch_ms: n.started_at_epoch_ms,
        completed_at_epoch_ms: n.completed_at_epoch_ms,
      },
      position: { x: 0, y: 0 },
      style: {
        background:
          n.status === "completed" || n.status === "DONE"
            ? "#e9f2ff"
            : n.status === "failed" || n.status === "ERROR"
              ? "#fee2e2"
              : "#f3f4f6",
        border: "1px solid #192438",
        borderRadius: "8px",
        fontSize: "12px",
        width: 150,
        textAlign: "center",
      },
    };
  });

  const edges: Edge[] = (payload.edges || []).map((e) => ({
    id: `${e.source}-${e.target}`,
    source: e.source,
    target: e.target,
    animated: true,
  }));

  return { nodes, edges };
};
