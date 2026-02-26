import type { Node, Edge } from "reactflow";

export interface TimelineNode {
  id: string;
  label: string;
  status: string;
  output?: any;
  error?: any;
  started_at_epoch_ms?: number;
  completed_at_epoch_ms?: number;
  [key: string]: any;
}

export interface TimelineEdge {
  source: string;
  target: string;
}

export interface TimelinePayload {
  nodes: TimelineNode[];
  edges: TimelineEdge[];
}

export const transformTimelineToFlow = (
  payload: TimelinePayload,
): { nodes: Node[]; edges: Edge[] } => {
  const nodes: Node[] = (payload.nodes || []).map((n) => {
    const { label, ...rest } = n;
    return {
      id: n.id,
      data: { label, ...rest },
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
