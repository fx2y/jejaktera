import { describe, expect, it } from "vitest";
import { buildTimelineGraph } from "../../apps/api/src/services/timelineAssembler.js";

describe("timeline assembler", () => {
  it("builds deterministic node and edge ids from ordered steps", () => {
    const graph = buildTimelineGraph("wf-1", "SUCCESS", [
      {
        function_id: 0,
        function_name: "upsert_artifact",
        output: null,
        error: null,
        started_at_epoch_ms: null,
        completed_at_epoch_ms: null,
        child_workflow_id: null,
      },
      {
        function_id: 1,
        function_name: "record_side_effect",
        output: null,
        error: null,
        started_at_epoch_ms: null,
        completed_at_epoch_ms: null,
        child_workflow_id: null,
      },
    ]);

    expect(graph.nodes).toEqual([
      {
        id: "wf-1:0",
        label: "upsert_artifact",
        status: "DONE",
        output: null,
        error: null,
        started_at_epoch_ms: undefined,
        completed_at_epoch_ms: undefined,
      },
      {
        id: "wf-1:1",
        label: "record_side_effect",
        status: "DONE",
        output: null,
        error: null,
        started_at_epoch_ms: undefined,
        completed_at_epoch_ms: undefined,
      },
    ]);
    expect(graph.edges).toEqual([{ id: "e:wf-1:seq:0", source: "wf-1:0", target: "wf-1:1" }]);
  });

  it("includes attachment references and child workflow edges", () => {
    const graph = buildTimelineGraph(
      "wf-parent",
      "SUCCESS",
      [
        {
          function_id: 0,
          function_name: "step1",
          output: null,
          error: null,
          started_at_epoch_ms: null,
          completed_at_epoch_ms: null,
          child_workflow_id: "wf-child-1",
        },
      ],
      [{ type: "artifact", id: 42, function_id: 0 }],
    );

    expect(graph.nodes[0]?.attachments).toEqual([{ type: "artifact", id: 42 }]);
    expect(graph.edges).toContainEqual({
      id: "e:wf-parent:child:0",
      source: "wf-parent:0",
      target: "wf-child-1:0",
    });
  });

  it("marks node as ERROR when step has error payload", () => {
    const graph = buildTimelineGraph("wf-2", "RUNNING", [
      {
        function_id: 2,
        function_name: "phase_2",
        output: null,
        error: { message: "boom" },
        started_at_epoch_ms: null,
        completed_at_epoch_ms: null,
        child_workflow_id: null,
      },
    ]);
    expect(graph.nodes[0]?.status).toBe("ERROR");
  });

  it("marks completed steps as DONE even when workflow status is ERROR", () => {
    const graph = buildTimelineGraph("wf-3", "ERROR", [
      {
        function_id: 3,
        function_name: "phase_1",
        output: { ok: true },
        error: null,
        started_at_epoch_ms: 100,
        completed_at_epoch_ms: 110,
        child_workflow_id: null,
      },
    ]);
    expect(graph.nodes[0]?.status).toBe("DONE");
  });

  it("keeps started but incomplete steps as RUNNING", () => {
    const graph = buildTimelineGraph("wf-4", "PENDING", [
      {
        function_id: 4,
        function_name: "phase_2",
        output: null,
        error: null,
        started_at_epoch_ms: 120,
        completed_at_epoch_ms: null,
        child_workflow_id: null,
      },
    ]);
    expect(graph.nodes[0]?.status).toBe("RUNNING");
  });
});
