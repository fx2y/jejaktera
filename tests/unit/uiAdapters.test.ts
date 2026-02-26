import { describe, expect, it } from "vitest";
import { transformTimelineToFlow } from "../../apps/ui/src/adapters/graphTransform.js";
import type { TimelineRes } from "@jejaktera/shared";

describe("UI Adapters (Cycle 4 Proof)", () => {
  it("transforms enriched timeline nodes with attachments and status evidence", () => {
    const payload: TimelineRes = {
      workflow_id: "wf-1",
      status: "RUNNING",
      nodes: [
        {
          id: "wf-1:0",
          label: "ingest",
          status: "DONE",
          output: { artifact_id: 42 },
          attachments: [
            { type: "artifact", id: 42 },
            { type: "receipt", id: "rb-100" },
          ],
        },
        {
          id: "wf-1:1",
          label: "process",
          status: "ERROR",
          error: "failed to parse",
          attachments: [],
        },
      ],
      edges: [{ id: "e1", source: "wf-1:0", target: "wf-1:1" }],
    };

    const { nodes, edges } = transformTimelineToFlow(payload);

    // Proof 1: Node identity and status mapping
    expect(nodes[0]?.id).toBe("wf-1:0");
    expect(nodes[0]?.className).toContain("wf-node-done");
    expect(nodes[1]?.className).toContain("wf-node-error");

    // Proof 2: Attachment evidence preservation (Cycle 4 Core)
    expect(nodes[0]?.data.attachments).toHaveLength(2);
    expect(nodes[0]?.data.attachments?.[0]?.type).toBe("artifact");
    expect(nodes[0]?.data.attachments?.[1]?.id).toBe("rb-100");

    // Proof 3: Output/Error fidelity (Inspector Invariant)
    expect(nodes[0]?.data.output).toEqual({ artifact_id: 42 });
    expect(nodes[1]?.data.error).toBe("failed to parse");

    // Proof 4: Edge connectivity
    expect(edges).toHaveLength(1);
    expect(edges[0]?.id).toBe("e1");
    expect(edges[0]?.source).toBe("wf-1:0");
  });

  it("handles empty nodes/edges gracefully", () => {
    const { nodes, edges } = transformTimelineToFlow({ nodes: [], edges: [] });
    expect(nodes).toEqual([]);
    expect(edges).toEqual([]);
  });
});
