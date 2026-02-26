import dagre from "dagre";
import type { Node, Edge } from "reactflow";

export interface LayoutOptions {
  nodeWidth: number;
  nodeHeight: number;
  rankdir: "TB" | "BT" | "LR" | "RL";
}

export const applyDagreLayout = (
  nodes: Node[],
  edges: Edge[],
  options: LayoutOptions = { nodeWidth: 150, nodeHeight: 50, rankdir: "TB" },
): Node[] => {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: options.rankdir, marginx: 20, marginy: 20 });
  g.setDefaultEdgeLabel(() => ({}));

  for (const node of nodes) {
    g.setNode(node.id, { width: options.nodeWidth, height: options.nodeHeight });
  }

  for (const edge of edges) {
    g.setEdge(edge.source, edge.target);
  }

  dagre.layout(g);

  return nodes.map((node) => {
    const nodeWithPos = g.node(node.id);
    return {
      ...node,
      position: {
        x: nodeWithPos.x - options.nodeWidth / 2,
        y: nodeWithPos.y - options.nodeHeight / 2,
      },
    };
  });
};
